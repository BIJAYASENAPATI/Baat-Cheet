import { baseApi } from "./baseApi";

export const adminAuditLogApi = baseApi.injectEndpoints({
    endpoints: (builder) => ({
        getAdminAuditLogs: builder.query({
            query: ({
                action,
                admin_id,
                target_user_id,
                report_id,
                from,
                to,
                limit = 50,
                offset = 0,
            } = {}) => {
                const params = { limit, offset };

                if (action) params.action = action;
                if (admin_id) params.admin_id = admin_id;
                if (target_user_id) params.target_user_id = target_user_id;
                if (report_id) params.report_id = report_id;
                if (from) params.from = from;
                if (to) params.to = to;

                return {
                    url: "/admin/audit-logs",
                    method: "GET",
                    params,
                };
            },
            providesTags: (result) => {
                const logs = Array.isArray(result?.logs) ? result.logs : [];
                return [
                    { type: "AuditLog", id: "LIST" },
                    ...logs.map((log) => ({ type: "AuditLog", id: log.id })),
                ];
            },
        }),

        getAdminAuditLogById: builder.query({
            query: (id) => ({
                url: `/admin/audit-logs/${id}`,
                method: "GET",
            }),
            transformResponse: (res) => res?.log || res,
            providesTags: (result, error, id) => [{ type: "AuditLog", id }],
        }),
    }),
});

export const {
    useGetAdminAuditLogsQuery,
    useGetAdminAuditLogByIdQuery,
} = adminAuditLogApi;
