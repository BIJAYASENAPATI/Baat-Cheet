const normalizeIdentity = (value) => {

    if (value === null || value === undefined) {
        return "";
    }


    return String(value).trim();
};


export const isUserBlocked = (blockedList, targetPhone) => {

    if (!Array.isArray(blockedList) || !targetPhone) {
        return false;
    }


    const target = normalizeIdentity(targetPhone);

    if (!target) {
        return false;
    }


    return blockedList.some((record) => {

        const blockedNumber = normalizeIdentity(
            record?.blocked || record?.blockedUser?.phone_number
        );


        return blockedNumber === target;
    });
};
