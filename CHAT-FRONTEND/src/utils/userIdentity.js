const normalizeValue = (value) => {

    if (
        value === null ||
        value === undefined
    ) {
        return "";
    }

    return String(value)
        .trim();
};


export const normalizePhoneNumber = (
    phoneNumber
) => {

    const value =
        normalizeValue(
            phoneNumber
        );

    if (!value) {
        return "";
    }


    return value.replace(
        /[\s()-]/g,
        ""
    );
};


export const isSameUser = (
    firstUser,
    secondUser
) => {

    if (
        !firstUser ||
        !secondUser
    ) {
        return false;
    }


    // -----------------------------------------
    // Compare database IDs when both exist
    // -----------------------------------------

    const firstId =
        normalizeValue(
            firstUser.id
        );

    const secondId =
        normalizeValue(
            secondUser.id
        );


    if (
        firstId &&
        secondId &&
        firstId === secondId
    ) {
        return true;
    }


    // -----------------------------------------
    // Compare phone numbers
    // -----------------------------------------

    const firstPhone =
        normalizePhoneNumber(
            firstUser.phone_number
        );

    const secondPhone =
        normalizePhoneNumber(
            secondUser.phone_number
        );


    if (
        firstPhone &&
        secondPhone &&
        firstPhone === secondPhone
    ) {
        return true;
    }


    return false;
};
