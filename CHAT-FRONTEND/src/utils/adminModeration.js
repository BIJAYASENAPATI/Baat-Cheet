export const getAdminMutationErrorMessage = (error) => {
    return (
        error?.data?.error ||
        error?.data?.message ||
        error?.error ||
        "Admin action failed."
    );
};
