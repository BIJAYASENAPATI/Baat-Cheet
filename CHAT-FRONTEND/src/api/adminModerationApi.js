import { baseApi } from "./baseApi";

export const adminModerationApi = baseApi.injectEndpoints({
    endpoints: (builder) => ({
        warnUser: builder.mutation({
            query: ({ userId, reason, message, report_id }) => ({
                url: `/admin/users/${encodeURIComponent(userId)}/warn`,
                method: "POST",
                body: {
                    reason,
                    message,
                    ...(report_id != null ? { report_id } : {}),
                },
            }),
            invalidatesTags: (_result, _error, arg) => [
                { type: "AdminUser", id: arg.userId },
                { type: "AdminUser", id: "LIST" },
            ],
        }),

        suspendUser: builder.mutation({
            query: ({ userId, reason, days, report_id }) => ({
                url: `/admin/users/${encodeURIComponent(userId)}/suspend`,
                method: "POST",
                body: {
                    reason,
                    days,
                    ...(report_id != null ? { report_id } : {}),
                },
            }),
            invalidatesTags: (_result, _error, arg) => [
                { type: "AdminUser", id: arg.userId },
                { type: "AdminUser", id: "LIST" },
            ],
        }),

        banUser: builder.mutation({
            query: ({ userId, reason, report_id }) => ({
                url: `/admin/users/${encodeURIComponent(userId)}/ban`,
                method: "POST",
                body: {
                    reason,
                    ...(report_id != null ? { report_id } : {}),
                },
            }),
            invalidatesTags: (_result, _error, arg) => [
                { type: "AdminUser", id: arg.userId },
                { type: "AdminUser", id: "LIST" },
            ],
        }),

        unbanUser: builder.mutation({
            query: ({ userId }) => ({
                url: `/admin/users/${encodeURIComponent(userId)}/unban`,
                method: "POST",
            }),
            invalidatesTags: (_result, _error, arg) => [
                { type: "AdminUser", id: arg.userId },
                { type: "AdminUser", id: "LIST" },
            ],
        }),
    }),
});

export const {
    useWarnUserMutation,
    useSuspendUserMutation,
    useBanUserMutation,
    useUnbanUserMutation,
} = adminModerationApi;
