// YSM-Transaktions-App: reine Logik (in Node testbar via module.exports) + DOM-Wiring (nur Browser)
(function (global) {
    'use strict';

    // ---------- Reine Logik ----------

    function generateGUID() {
        return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
            const r = Math.random() * 16 | 0;
            const v = c === 'x' ? r : (r & 0x3 | 0x8);
            return v.toString(16);
        });
    }

    function buildInitCsv(id, balance, transactionCounter) {
        return `${id},${balance},${transactionCounter}`;
    }

    function parseInitCsv(csv) {
        const parts = csv.trim().split(',');
        if (parts.length !== 3) return null;
        const balance = parseFloat(parts[1]);
        const transactionCounter = parseInt(parts[2]);
        if (isNaN(balance) || isNaN(transactionCounter)) return null;
        return { id: parts[0], balance: balance, transactionCounter: transactionCounter };
    }

    function buildConfirmCsv(other, own) {
        return `${other.id},${other.balance},${other.transactionCounter},${own.id},${own.balance},${own.transactionCounter}`;
    }

    function parseConfirmCsv(csv) {
        const parts = csv.trim().split(',');
        if (parts.length !== 6) return null;
        const myBalance = parseFloat(parts[1]);
        const myTransactionCounter = parseInt(parts[2]);
        const otherBalance = parseFloat(parts[4]);
        const otherTransactionCounter = parseInt(parts[5]);
        if ([myBalance, myTransactionCounter, otherBalance, otherTransactionCounter].some(isNaN)) return null;
        return {
            myUserId: parts[0],
            myBalance: myBalance,
            myTransactionCounter: myTransactionCounter,
            otherUserId: parts[3],
            otherBalance: otherBalance,
            otherTransactionCounter: otherTransactionCounter
        };
    }

    // Validierung der Bestätigungsdaten gegen den eigenen Zustand; null = ok, sonst Fehlermeldung
    function validateConfirm(parsed, own) {
        if (parsed.myBalance !== own.balance) return 'Ungültige balance.';
        if (parsed.myUserId !== own.id) return 'Ungültige userid.';
        if (parsed.myTransactionCounter !== own.transactionCounter) return 'Ungültiger transactionCounter.';
        return null;
    }

    // YSM-Kernregel: Betrag = min(balance) * percentage/100; bei gerader Counter-Summe erhält der Initiator.
    // ownIsInitiator=true: eigene Seite ist Initiator (confirm); false: die andere Seite (execute)
    function computeTransfer(ownBalance, ownCounter, otherBalance, otherCounter, percentage, ownIsInitiator) {
        const amount = (Math.min(ownBalance, otherBalance) * percentage) / 100;
        const initiatorReceives = ((ownCounter + otherCounter) % 2 === 0);
        const ownReceives = (ownIsInitiator === initiatorReceives);
        return {
            amount: amount,
            ownNewBalance: ownBalance + (ownReceives ? amount : -amount),
            otherNewBalance: otherBalance + (ownReceives ? -amount : amount)
        };
    }

    function buildHistoryCsv(userId, history) {
        let csv = 'userId,type,otherUserId,amount,ownBalance,otherBalance,timestamp\n';
        history.forEach(t => {
            csv += [
                `"${userId}"`,
                t.type,
                `"${t.otherUserId}"`,
                t.amount.toFixed(2),
                t.ownBalance.toFixed(2),
                t.otherBalance.toFixed(2),
                new Date(t.timestamp).toISOString()
            ].join(',') + '\n';
        });
        return csv;
    }

    // Zerlegt einen CSV-Text in QR-taugliche Chunks (an Zeilengrenzen)
    function chunkCsv(csvContent, chunkSize) {
        const chunks = [];
        let rest = csvContent;
        while (rest.length > 0) {
            let cut = Math.min(chunkSize, rest.length);
            if (rest.length > chunkSize) {
                const nl = rest.lastIndexOf('\n', chunkSize);
                if (nl > 0) cut = nl + 1;
            }
            chunks.push(rest.slice(0, cut));
            rest = rest.slice(cut);
        }
        return chunks;
    }

    const api = {
        generateGUID: generateGUID,
        buildInitCsv: buildInitCsv,
        parseInitCsv: parseInitCsv,
        buildConfirmCsv: buildConfirmCsv,
        parseConfirmCsv: parseConfirmCsv,
        validateConfirm: validateConfirm,
        computeTransfer: computeTransfer,
        buildHistoryCsv: buildHistoryCsv,
        chunkCsv: chunkCsv
    };

    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    global.YsmCore = api;

    // ---------- DOM / App (nur im Browser) ----------
    if (typeof document === 'undefined') return;

    let userId = '';
    let balance = 0;
    let transactionCounter = 0;
    let transactionInProgress = null;
    let transactionHistory = [];
    // Fester Prozentsatz für alle Teilnehmer – darf nicht änderbar sein, sonst rechnen die Seiten unterschiedlich
    const percentage = 10;

    function showModeSelect() {
        document.getElementById('init-transaction-btn').disabled = false;
        document.getElementById('execute-transaction-btn').disabled = false;
        document.getElementById('mode-select').style.display = 'block';
        document.getElementById('init').style.display = 'none';
        document.getElementById('execute').style.display = 'none';
        document.getElementById('confirm').style.display = 'none';
        document.getElementById('init-qrcode').style.display = 'none';
        document.getElementById('execute-qrcode').style.display = 'none';
        document.getElementById('scan-input').value = '';
        document.getElementById('confirm-input').value = '';
    }

    document.addEventListener('DOMContentLoaded', function () {
        userId = generateGUID();
        document.getElementById('user-id').textContent = userId;

        balance = 1000;
        document.getElementById('balance').textContent = balance;

        transactionCounter = Math.floor(Math.random() * 2);
        document.getElementById('transaction-counter').textContent = transactionCounter;

        document.getElementById('init-transaction-btn').addEventListener('click', initTransaction);
        document.getElementById('execute-transaction-btn').addEventListener('click', executeTransaction);
        document.getElementById('confirm-transaction-btn').addEventListener('click', confirmTransaction);

        document.getElementById('mode-begin-btn').addEventListener('click', function () {
            document.getElementById('mode-select').style.display = 'none';
            document.getElementById('init').style.display = 'block';
        });
        document.getElementById('mode-execute-btn').addEventListener('click', function () {
            document.getElementById('mode-select').style.display = 'none';
            document.getElementById('execute').style.display = 'block';
        });
        document.getElementById('back-to-mode-btn-1').addEventListener('click', showModeSelect);
        document.getElementById('back-to-mode-btn-2').addEventListener('click', showModeSelect);
        document.getElementById('back-to-mode-btn-3').addEventListener('click', showModeSelect);

        document.getElementById('export-history-btn').addEventListener('click', exportHistory);

        document.getElementById('download-csv-btn').addEventListener('click', downloadHistoryCsv);

        document.getElementById('scan-qr-btn').addEventListener('click', function () {
            toggleScanner('qr-reader', 'scan-input', 'scan-qr-btn');
        });
        document.getElementById('confirm-qr-btn').addEventListener('click', function () {
            toggleScanner('qr-reader-confirm', 'confirm-input', 'confirm-qr-btn');
        });

        showModeSelect();
    });

    function initTransaction() {
        document.getElementById('init-transaction-btn').disabled = true;

        // Init-Sektion mit QR/CSV bleibt sichtbar (zum Zeigen), Confirm kommt zusätzlich darunter
        document.getElementById('confirm').style.display = 'block';

        const transactionData = {
            id: userId,
            balance: balance,
            transactionCounter: transactionCounter,
            percentage: percentage,
            timestamp: new Date().toISOString()
        };

        const csv = buildInitCsv(transactionData.id, transactionData.balance, transactionData.transactionCounter);
        document.getElementById('csv-init').value = csv;

        generateQRCode('qrcode-init', csv);

        transactionInProgress = transactionData;

        document.getElementById('init-qrcode').style.display = 'block';
        document.getElementById('execute-qrcode').style.display = 'none';
    }

    function executeTransaction() {
        document.getElementById('confirm').style.display = 'none';
        const csv = document.getElementById('scan-input').value.trim();
        if (!csv) {
            alert('Bitte geben Sie die CSV-Daten ein.');
            return;
        }

        const other = parseInitCsv(csv);
        if (!other) {
            alert('Ungültige CSV-Daten. Erwartet: id,kontostand,transaktionszähler');
            return;
        }

        // Execute-Seite ist NICHT der Initiator
        const result = computeTransfer(balance, transactionCounter, other.balance, other.transactionCounter, percentage, false);

        const confirmCsv = buildConfirmCsv(other, { id: userId, balance: balance, transactionCounter: transactionCounter });
        document.getElementById('csv-execute').value = confirmCsv;

        generateQRCode('qrcode-execute', confirmCsv);

        document.getElementById('execute-qrcode').style.display = 'block';
        document.getElementById('init-qrcode').style.display = 'none';

        balance = result.ownNewBalance;
        transactionCounter++;
        document.getElementById('balance').textContent = balance;
        document.getElementById('transaction-counter').textContent = transactionCounter;

        addToTransactionHistory({
            type: 'execute',
            otherUserId: other.id,
            amount: result.amount,
            ownBalance: result.ownNewBalance,
            otherBalance: result.otherNewBalance,
            timestamp: new Date().toISOString()
        });
    }

    function confirmTransaction() {
        const csv = document.getElementById('confirm-input').value.trim();
        if (!csv) {
            alert('Bitte geben Sie die CSV-Daten ein.');
            return;
        }

        const parsed = parseConfirmCsv(csv);
        if (!parsed) {
            alert('Ungültige CSV-Daten. Erwartet: id,kontostand,transaktionszähler,id1,kontostand1,transaktionszähler1');
            return;
        }

        const validationError = validateConfirm(parsed, { id: userId, balance: balance, transactionCounter: transactionCounter });
        if (validationError) {
            alert(validationError);
            return;
        }

        showModeSelect();

        // Confirm-Seite IST der Initiator
        const result = computeTransfer(balance, transactionCounter, parsed.otherBalance, parsed.otherTransactionCounter, percentage, true);

        balance = result.ownNewBalance;
        transactionCounter++;
        document.getElementById('balance').textContent = balance;
        document.getElementById('transaction-counter').textContent = transactionCounter;

        transactionInProgress = null;

        document.getElementById('init-qrcode').style.display = 'none';
        document.getElementById('execute-qrcode').style.display = 'none';
        document.getElementById('scan-input').value = '';
        document.getElementById('confirm-input').value = '';

        addToTransactionHistory({
            type: 'confirm',
            otherUserId: parsed.otherUserId,
            ownBalance: result.ownNewBalance,
            otherBalance: result.otherNewBalance,
            amount: result.amount,
            timestamp: new Date().toISOString()
        });
    }

    function exportHistory() {
        if (transactionHistory.length === 0) {
            alert('Es sind noch keine Transaktionen für den Export vorhanden.');
            return;
        }

        const csvContent = buildHistoryCsv(userId, transactionHistory);
        lastExportCsv = csvContent;
        document.getElementById('csv-export').value = csvContent;

        // QR-Code(s): bei langem Verlauf in Chunks aufteilen (QR-Kapazität ca. 2900 Zeichen)
        const container = document.getElementById('qrcode-export');
        container.innerHTML = '';
        const CHUNK_SIZE = 2000;
        const chunks = chunkCsv(csvContent, CHUNK_SIZE);
        chunks.forEach((chunk, i) => {
            const wrapper = document.createElement('div');
            wrapper.style.marginBottom = '12px';
            const label = document.createElement('p');
            label.textContent = chunks.length > 1 ? `QR ${i + 1}/${chunks.length}` : 'QR-Code';
            const qrDiv = document.createElement('div');
            wrapper.appendChild(label);
            wrapper.appendChild(qrDiv);
            container.appendChild(wrapper);
            const text = chunks.length > 1 ? `YSMCHUNK ${i + 1}/${chunks.length} ${chunk}` : chunk;
            new QRCode(qrDiv, { text: text, width: 128, height: 128, correctLevel: QRCode.CorrectLevel.L });
        });

        const exportSectionContent = document.getElementById('export-section-content');
        exportSectionContent.style.display = 'block';
        exportSectionContent.scrollIntoView({ behavior: 'smooth' });

        document.getElementById('download-csv-btn').style.display = 'inline-block';
    }

    // Export-CSV als echte Datei herunterladen (Blob + a[download])
    let lastExportCsv = '';
    function downloadHistoryCsv() {
        if (!lastExportCsv) return;
        const blob = new Blob([lastExportCsv], { type: 'text/csv' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `verlauf-${userId.slice(0, 8)}.csv`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    }

    // QR-Scanner per Kamera (erfordert HTTPS oder localhost)
    const scanners = {};

    function toggleScanner(readerId, inputId, btnId) {
        if (scanners[readerId]) {
            stopScanner(readerId, btnId);
            return;
        }
        const reader = document.getElementById(readerId);
        reader.style.display = 'block';
        document.getElementById(btnId).textContent = 'Scannen stoppen';
        const scanner = new Html5Qrcode(readerId);
        scanners[readerId] = scanner;
        scanner.start(
            { facingMode: 'environment' },
            { fps: 10, qrbox: 250 },
            function (decodedText) {
                document.getElementById(inputId).value = decodedText;
                stopScanner(readerId, btnId);
            },
            function () {}
        ).catch(function (err) {
            alert('Kamera konnte nicht gestartet werden: ' + err);
            stopScanner(readerId, btnId);
        });
    }

    function stopScanner(readerId, btnId) {
        const scanner = scanners[readerId];
        if (scanner) {
            scanner.stop().catch(function () {});
            delete scanners[readerId];
        }
        document.getElementById(readerId).style.display = 'none';
        document.getElementById(btnId).textContent = 'Per Kamera scannen';
    }

    function generateQRCode(elementId, text) {
        const qrcodeElement = document.getElementById(elementId);
        if (!qrcodeElement) return;
        qrcodeElement.innerHTML = '';
        new QRCode(qrcodeElement, { text: text, width: 128, height: 128 });
    }

    function addToTransactionHistory(transaction) {
        transactionHistory.push(transaction);
        updateTransactionHistoryDisplay();
    }

    function updateTransactionHistoryDisplay() {
        const historyElement = document.getElementById('transaction-history');
        historyElement.innerHTML = '';

        if (transactionHistory.length === 0) {
            historyElement.innerHTML = '<p>Keine Transaktionen.</p>';
            return;
        }

        transactionHistory.forEach((t, index) => {
            const div = document.createElement('div');
            div.className = 'transaction-info';
            div.innerHTML = `
                <p><strong>Transaktion ${index + 1}:</strong></p>
                <p>Typ: ${t.type}</p>
                <p>Anderer Benutzer: ${t.otherUserId}</p>
                <p>Betrag: ${t.amount.toFixed(2)} €</p>
                <p>My Guthaben: ${t.ownBalance.toFixed(2)} €</p>
                <p>other Guthaben2: ${t.otherBalance.toFixed(2)} €</p>
                <p>Zeitstempel: ${new Date(t.timestamp).toLocaleString()}</p>
            `;
            historyElement.appendChild(div);
        });
    }
})(typeof window !== 'undefined' ? window : globalThis);
