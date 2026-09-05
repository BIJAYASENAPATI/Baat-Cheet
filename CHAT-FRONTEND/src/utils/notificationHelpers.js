export const normalizeNotifications = (response) => {
    return Array.isArray(response) ? response : [];
};
