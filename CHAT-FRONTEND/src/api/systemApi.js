import { baseApi } from "./baseApi";

export const systemApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getSystemStatus: builder.query({
      query: () => ({
        url: "/api/system/status",
        method: "GET",
      }),
      providesTags: ["SystemSettings"],
    }),

    getAdminSettings: builder.query({
      query: () => ({
        url: "/admin/settings",
        method: "GET",
      }),
      providesTags: ["SystemSettings"],
    }),

    updateAdminSettings: builder.mutation({
      query: (settings) => ({
        url: "/admin/settings",
        method: "PUT",
        body: settings,
      }),
      invalidatesTags: ["SystemSettings"],
    }),
  }),
});

export const {
  useGetSystemStatusQuery,
  useGetAdminSettingsQuery,
  useUpdateAdminSettingsMutation,
} = systemApi;
