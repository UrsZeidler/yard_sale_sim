// YSM-Simulation: 10 Agenten, Init->Execute->Confirm Mechanik wie in ysm.html
const AGENT_COUNT = 10;
const START_BALANCE = 1000;
const ROUNDS = 500;

function generateGUID() {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
        const r = Math.random() * 16 | 0;
        const v = c === 'x' ? r : (r & 0x3 | 0x8);
        return v.toString(16);
    });
}

function createAgent() {
    return {
        id: generateGUID(),
        balance: START_BALANCE,
        transactionCounter: Math.floor(Math.random() * 2), // 0 oder 1
        history: []
    };
}

// Init (Initiator A): CSV id,balance,counter
function initTransaction(a, percentage) {
    if (isNaN(percentage) || percentage < 1 || percentage > 100) {
        throw new Error('Ungueltiger Prozentsatz: ' + percentage);
    }
    return { id: a.id, balance: a.balance, transactionCounter: a.transactionCounter, percentage: percentage };
}

// Execute (Seite B): bucht sofort, liefert Bestätigungs-CSV
function executeTransaction(b, initCsv) {
    const sum = b.transactionCounter + initCsv.transactionCounter;
    const smallerBalance = Math.min(b.balance, initCsv.balance);
    const transferAmount = (smallerBalance * initCsv.percentage) / 100;

    let newBalance, otherNewBalance;
    if (sum % 2 === 1) {
        newBalance = b.balance + transferAmount;
        otherNewBalance = initCsv.balance - transferAmount;
    } else {
        newBalance = b.balance - transferAmount;
        otherNewBalance = initCsv.balance + transferAmount;
    }

    // Bestätigungs-CSV mit den Werten VOR der eigenen Buchung (wie in ysm.html)
    const confirmCsv = {
        myUserId: initCsv.id, myBalance: initCsv.balance, myTransactionCounter: initCsv.transactionCounter,
        otherUserId: b.id, otherBalance: b.balance, otherTransactionCounter: b.transactionCounter,
        transferAmount: transferAmount
    };

    b.balance = newBalance;
    b.transactionCounter++;
    b.history.push({ type: 'execute', otherUserId: initCsv.id, amount: transferAmount, ownBalance: newBalance, otherBalance: otherNewBalance, timestamp: new Date().toISOString() });

    return confirmCsv;
}

// Confirm (Initiator A): validiert und bucht
function confirmTransaction(a, confirmCsv) {
    if (confirmCsv.myBalance !== a.balance) throw new Error('Validierung fehlgeschlagen: balance ' + confirmCsv.myBalance + ' != ' + a.balance);
    if (confirmCsv.myUserId !== a.id) throw new Error('Validierung fehlgeschlagen: userid');
    if (confirmCsv.myTransactionCounter !== a.transactionCounter) throw new Error('Validierung fehlgeschlagen: counter');

    const sum = a.transactionCounter + confirmCsv.otherTransactionCounter;
    const smallerBalance = Math.min(confirmCsv.myBalance, confirmCsv.otherBalance);
    const transferAmount = (smallerBalance * confirmCsv.percentage) / 100;

    let newBalance, otherNewBalance;
    if (sum % 2 === 0) {
        newBalance = a.balance + transferAmount;
        otherNewBalance = confirmCsv.otherBalance - transferAmount;
    } else {
        newBalance = a.balance - transferAmount;
        otherNewBalance = confirmCsv.otherBalance + transferAmount;
    }

    a.balance = newBalance;
    a.transactionCounter++;
    a.history.push({ type: 'confirm', otherUserId: confirmCsv.otherUserId, amount: transferAmount, ownBalance: newBalance, otherBalance: otherNewBalance, timestamp: new Date().toISOString() });
    return { transferAmount: transferAmount, newBalance: newBalance };
}

const agents = Array.from({ length: AGENT_COUNT }, createAgent);
const initialSum = agents.reduce((s, a) => s + a.balance, 0);

let errors = 0;
let totalTransferred = 0;
let initiatorWins = 0;
let executorWins = 0;

function pickPair() {
    const i = Math.floor(Math.random() * agents.length);
    let j = Math.floor(Math.random() * agents.length);
    while (j === i) j = Math.floor(Math.random() * agents.length);
    return [agents[i], agents[j]];
}

for (let round = 1; round <= ROUNDS; round++) {
    const [a, b] = pickPair();
    const percentage = 1 + Math.floor(Math.random() * 100); // 1-100 %

    try {
        const initCsv = initTransaction(a, percentage);
        initCsv.percentage = percentage;
        const confirmCsv = executeTransaction(b, initCsv);
        confirmCsv.percentage = percentage;
        const result = confirmTransaction(a, confirmCsv);

        totalTransferred += result.transferAmount;
        const sum = (initCsv.transactionCounter) + (confirmCsv.otherTransactionCounter);
        if (sum % 2 === 0) initiatorWins++; else executorWins++;

        const sumNow = agents.reduce((s, x) => s + x.balance, 0);
        if (Math.abs(sumNow - initialSum) > 1e-9) {
            errors++;
            if (errors <= 5) console.error(`Round ${round}: GELDERHALTUNG verletzt! Summe=${sumNow}, erwartet=${initialSum}`);
        }
        for (const x of agents) {
            if (x.balance < -1e-9) {
                errors++;
                if (errors <= 5) console.error(`Round ${round}: negativer Saldo bei ${x.id}: ${x.balance}`);
            }
        }
    } catch (e) {
        errors++;
        console.error(`Round ${round}: FEHLER: ${e.message}`);
    }
}

console.log('=== YSM-Simulation Ergebnis ===');
console.log(`Agenten: ${AGENT_COUNT}, Runden/Transaktionen: ${ROUNDS}`);
console.log(`Fehler: ${errors}`);
console.log(`Gesamtsumme vorher: ${initialSum.toFixed(2)} €, nachher: ${agents.reduce((s, a) => s + a.balance, 0).toFixed(2)} €`);
console.log(`Transferiertes Gesamtvolumen: ${totalTransferred.toFixed(2)} €`);
console.log(`Initiator gewinnt (gerade Summe): ${initiatorWins}, Execute-Seite gewinnt (ungerade Summe): ${executorWins}`);
console.log('\nEndsalden:');
const sorted = [...agents].sort((x, y) => y.balance - x.balance);
for (const a of sorted) {
    console.log(`  ${a.id.slice(0, 8)}… : ${a.balance.toFixed(2)} €  (Counter=${a.transactionCounter}, Transaktionen=${a.history.length})`);
}

// Optional: Export pro Agent eine CSV im Format des ysm.html-Exports (für web/visualisation.html)
if (process.argv.includes('--csv')) {
    const fs = require('fs');
    const dir = 'web/examples';
    fs.mkdirSync(dir, { recursive: true });
    for (const a of agents) {
        let csv = 'userId,type,otherUserId,amount,ownBalance,otherBalance,timestamp\n';
        for (const t of a.history) {
            csv += `"${a.id}",${t.type},"${t.otherUserId}",${t.amount.toFixed(2)},${t.ownBalance.toFixed(2)},${t.otherBalance.toFixed(2)},${t.timestamp}\n`;
        }
        const file = `${dir}/agent-${a.id.slice(0, 8)}.csv`;
        fs.writeFileSync(file, csv);
        console.log(`CSV exportiert: ${file} (${a.history.length} Transaktionen)`);
    }
}
