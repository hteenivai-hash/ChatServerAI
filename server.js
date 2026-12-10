const express = require('express');
const app = express();
const PORT = process.env.PORT || 3000;

// Parse JSON bodies (up to 1MB)
app.use(express.json());

// In-memory message queue: recipientHash -> Array of encrypted items
const messageStore = new Map();

// POST /api/send - Route and temporarily store encrypted message
app.post('/api/send', (req, res) => {
    try {
        const { recipientHash, senderPubKey, encryptedPayload, timestamp } = req.body;
        
        if (!recipientHash || !encryptedPayload || !senderPubKey) {
            return res.status(400).json({ error: 'Missing required fields' });
        }

        if (!messageStore.has(recipientHash)) {
            messageStore.set(recipientHash, []);
        }

        const messages = messageStore.get(recipientHash);
        messages.push({
            senderPubKey,
            encryptedPayload,
            timestamp: timestamp || Date.now()
        });

        // Limit queue size per recipient
        if (messages.length > 50) messages.shift();

        console.log(`[Relay] Routed encrypted message to hash: ${recipientHash.substring(0, 8)}...`);
        return res.status(200).json({ status: 'success', queuedCount: messages.length });
    } catch (err) {
        console.error('[Relay] Error handling /send:', err);
        return res.status(500).json({ error: 'Internal server error' });
    }
});

// GET /api/messages/:recipientHash - Poll pending encrypted messages
app.get('/api/messages/:recipientHash', (req, res) => {
    try {
        const { recipientHash } = req.params;
        const messages = messageStore.get(recipientHash) || [];

        // Deliver and clear queue
        messageStore.set(recipientHash, []);

        console.log(`[Relay] Delivered ${messages.length} messages to hash: ${recipientHash.substring(0, 8)}...`);
        return res.status(200).json(messages);
    } catch (err) {
        console.error('[Relay] Error handling /messages:', err);
        return res.status(500).json({ error: 'Internal server error' });
    }
});

app.get('/', (req, res) => {
    res.send('SecureChat Relay Server is running securely (E2EE - Zero plaintext access).');
});

app.listen(PORT, () => {
    console.log(`SecureChat Relay Server listening on port ${PORT}`);
});
