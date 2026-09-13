// Small shared helper for Socket.IO signaling.
// Also keeps a shared "busy" state so 1:1 calls and group calls
// cannot overlap for the same user.

function relayToUser(
    io,
    fromUserId,
    targetUserId,
    event,
    payload = {}
) {
    if (!targetUserId) return;
    const rawTarget = String(targetUserId).trim();
    const cleanTarget = rawTarget.replace(/^\+/, "");

    io.to(`user:${rawTarget}`).emit(event, {
        from: fromUserId,
        ...payload,
    });

    if (cleanTarget !== rawTarget) {
        io.to(`user:${cleanTarget}`).emit(event, {
            from: fromUserId,
            ...payload,
        });
    }
}


// ============================================================
// SHARED BUSY USER TRACKER

const busyUsers = new Map();

function markBusy(userId, type, id) {
    busyUsers.set(userId, {
        type,
        id,
    });
}

function clearBusy(userId) {
    busyUsers.delete(userId);
}

function isBusy(userId) {
    return busyUsers.has(userId);
}

function getBusyInfo(userId) {
    return busyUsers.get(userId) || null;
}


module.exports = { relayToUser, markBusy, clearBusy, isBusy, getBusyInfo, };