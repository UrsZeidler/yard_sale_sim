// Tests für die echte App-Logik aus web/ysm.js (nicht nur eine Kopie der Logik)
const test = require('node:test');
const assert = require('node:assert');
const ysm = require('../ysm.js');

test('generateGUID erzeugt gültige UUID-v4-ähnliche IDs', () => {
    const id = ysm.generateGUID();
    assert.match(id, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    assert.notStrictEqual(ysm.generateGUID(), ysm.generateGUID());
});

test('Init-CSV: build/parse Roundtrip', () => {
    const csv = ysm.buildInitCsv('abc-123', 1000, 1);
    assert.strictEqual(csv, 'abc-123,1000,1');
    assert.deepStrictEqual(ysm.parseInitCsv(csv), { id: 'abc-123', balance: 1000, transactionCounter: 1 });
});

test('parseInitCsv lehnt ungültige Daten ab', () => {
    assert.strictEqual(ysm.parseInitCsv(''), null);
    assert.strictEqual(ysm.parseInitCsv('a,b'), null);
    assert.strictEqual(ysm.parseInitCsv('a,b,c'), null); // nicht numerisch
    assert.strictEqual(ysm.parseInitCsv('a,1.5,2,extra'), null);
});

test('Confirm-CSV: build/parse Roundtrip mit 6 Feldern', () => {
    const other = { id: 'B', balance: 800, transactionCounter: 3 };
    const own = { id: 'A', balance: 1000, transactionCounter: 2 };
    const csv = ysm.buildConfirmCsv(other, own);
    assert.strictEqual(csv, 'B,800,3,A,1000,2');
    assert.deepStrictEqual(ysm.parseConfirmCsv(csv), {
        myUserId: 'B', myBalance: 800, myTransactionCounter: 3,
        otherUserId: 'A', otherBalance: 1000, otherTransactionCounter: 2
    });
});

test('validateConfirm akzeptiert korrekte Daten und lehnt Abweichungen ab', () => {
    const own = { id: 'A', balance: 1000, transactionCounter: 2 };
    const parsed = { myUserId: 'A', myBalance: 1000, myTransactionCounter: 2, otherUserId: 'B', otherBalance: 800, otherTransactionCounter: 3 };
    assert.strictEqual(ysm.validateConfirm(parsed, own), null);
    assert.strictEqual(ysm.validateConfirm({ ...parsed, myBalance: 999 }, own), 'Ungültige balance.');
    assert.strictEqual(ysm.validateConfirm({ ...parsed, myUserId: 'X' }, own), 'Ungültige userid.');
    assert.strictEqual(ysm.validateConfirm({ ...parsed, myTransactionCounter: 5 }, own), 'Ungültiger transactionCounter.');
});

test('computeTransfer: Betrag basiert auf kleinerem Guthaben', () => {
    const r = ysm.computeTransfer(1000, 0, 400, 0, 10, true);
    assert.strictEqual(r.amount, 40);
});

test('computeTransfer: Paritätsregel – gerade Summe: Initiator erhält', () => {
    // Summe 0+0=2 (gerade) -> Initiator gewinnt
    const r = ysm.computeTransfer(1000, 0, 500, 0, 10, true);
    assert.strictEqual(r.ownNewBalance, 1050); // eigene Seite ist Initiator
    assert.strictEqual(r.otherNewBalance, 450);
});

test('computeTransfer: ungerade Summe – Initiator zahlt', () => {
    const r = ysm.computeTransfer(1000, 1, 500, 0, 10, true); // Summe 1 (ungerade)
    assert.strictEqual(r.ownNewBalance, 950);
    assert.strictEqual(r.otherNewBalance, 550);
});

test('computeTransfer: Execute-Perspektive (ownIsInitiator=false) ist konsistent zur Confirm-Perspektive', () => {
    // derselbe Vorgang aus Sicht beider Seiten: A initiiert (Counter 0), B führt aus (Counter 1) -> Summe 1, ungerade -> Initiator A zahlt
    const fromA = ysm.computeTransfer(1000, 0, 500, 1, 10, true);  // confirm bei A
    const fromB = ysm.computeTransfer(500, 1, 1000, 0, 10, false); // execute bei B
    assert.strictEqual(fromA.amount, fromB.amount);
    // A zahlt, B erhält: Salden sind gespiegelt
    assert.strictEqual(fromA.ownNewBalance, 950);
    assert.strictEqual(fromB.ownNewBalance, 550);
    // Gelderhaltung über beide Seiten
    assert.strictEqual(fromA.ownNewBalance + fromA.otherNewBalance, 1500);
    assert.strictEqual(fromB.ownNewBalance + fromB.otherNewBalance, 1500);
});

test('buildHistoryCsv erzeugt das Export-Format des Visualizers', () => {
    const csv = ysm.buildHistoryCsv('A', [
        { type: 'execute', otherUserId: 'B', amount: 40, ownBalance: 1040, otherBalance: 960, timestamp: '2026-01-01T10:00:00.000Z' }
    ]);
    assert.strictEqual(csv, 'userId,type,otherUserId,amount,ownBalance,otherBalance,timestamp\n"A",execute,"B",40.00,1040.00,960.00,2026-01-01T10:00:00.000Z\n');
});

test('chunkCsv: kurzer Text ergibt einen Chunk, langer wird an Zeilengrenzen geteilt', () => {
    const short = 'a,b\n1,2\n';
    assert.deepStrictEqual(ysm.chunkCsv(short, 2000), [short]);

    let long = 'header\n';
    for (let i = 0; i < 500; i++) long += `"user-${i}",execute,"other",10.00,990.00,1010.00,2026-01-01T10:00:00.000Z\n`;
    const chunks = ysm.chunkCsv(long, 2000);
    assert.ok(chunks.length > 1);
    assert.strictEqual(chunks.join(''), long); // Zusammensetzen ergibt Original
    chunks.forEach(c => assert.ok(c.length <= 2000));
});
