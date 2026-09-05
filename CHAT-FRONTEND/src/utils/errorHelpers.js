export const getApiErrorMessage = (
    error,
    fallbackMessage = "Something went wrong."
) => {

    if (!error) {
        return fallbackMessage;
    }


    if (
        typeof error?.data?.message === "string"
    ) {
        return error.data.message;
    }


    if (
        typeof error?.data?.error === "string"
    ) {
        return error.data.error;
    }


    if (
        typeof error?.error === "string"
    ) {
        return error.error;
    }


    if (
        error?.status === "FETCH_ERROR"
    ) {
        return "Unable to connect to the server. Please check your connection and try again.";
    }


    if (
        error?.status === "TIMEOUT_ERROR"
    ) {
        return "The request took too long. Please try again.";
    }


    if (
        error?.status === 500
    ) {
        return "The server could not complete the search. Please try again.";
    }


    return fallbackMessage;
};
