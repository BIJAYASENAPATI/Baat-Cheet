import { baseApi } from "./baseApi";

export const warningApi = baseApi.injectEndpoints({
    endpoints: (builder) => ({
        // =========================
        // GET MY WARNINGS
        // =========================
        getWarnings: builder.query({
            query: ({ acknowledged, limit = 50, offset = 0 } = {}) => {
                const params = {
                    limit,
                    offset,
                };

                if (acknowledged !== undefined) {
                    params.acknowledged = acknowledged;
                }

                return {
                    url: "/warnings",
                    method: "GET",
                    params,
                };
            },

            providesTags: (result) => {
                const warnings = Array.isArray(result) ? result : [];

                return [
                    { type: "Warning", id: "LIST" },
                    { type: "Warning", id: "UNACKNOWLEDGED" },
                    ...warnings.map((warning) => ({
                        type: "Warning",
                        id: warning.id,
                    })),
                ];
            },
        }),

        // =========================
        // ACKNOWLEDGE WARNING
        // =========================
        acknowledgeWarning: builder.mutation({
            query: (warningId) => ({
                url: `/warnings/${warningId}/acknowledge`,
                method: "PATCH",
            }),

            invalidatesTags: (result, error, warningId) => {
                if (error) {
                    return [];
                }

                return [
                    { type: "Warning", id: warningId },
                    { type: "Warning", id: "LIST" },
                    { type: "Warning", id: "UNACKNOWLEDGED" },
                    { type: "Notification", id: "LIST" },
                    { type: "Notification", id: "UNREAD_COUNT" },
                ];
            },
        }),
    }),
});

export const {
    useGetWarningsQuery,
    useLazyGetWarningsQuery,
    useAcknowledgeWarningMutation,
} = warningApi;
