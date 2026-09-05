export const extractUserFromResponse = (response) => {

    if (!response) {
        return null;
    }


    const possibleUser =
        response?.user ??
        response?.data?.user ??
        response?.data ??
        response;


    if (
        !possibleUser ||
        typeof possibleUser !== "object"
    ) {
        return null;
    }


    const hasUserIdentity =
        possibleUser.id != null ||
        possibleUser.phone_number ||
        possibleUser.email;


    return hasUserIdentity
        ? possibleUser
        : null;
};
