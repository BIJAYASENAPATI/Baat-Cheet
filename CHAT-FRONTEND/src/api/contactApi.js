import { baseApi } from "./baseApi";

export const contactApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getContacts: builder.query({
      query: () => "/api/contacts",
      providesTags: (result) =>
        result?.contacts
          ? [
              ...result.contacts.map(({ contact_phone }) => ({
                type: "Contact",
                id: contact_phone,
              })),
              { type: "Contact", id: "LIST" },
            ]
          : [{ type: "Contact", id: "LIST" }],
    }),

    saveContact: builder.mutation({
      query: ({ contact_phone, saved_name }) => ({
        url: "/api/contacts",
        method: "POST",
        body: { contact_phone, saved_name },
      }),
      invalidatesTags: (result, error, { contact_phone }) => [
        { type: "Contact", id: contact_phone },
        { type: "Contact", id: "LIST" },
        { type: "User" },
        { type: "Chat" },
        { type: "Friend" },
      ],
    }),

    deleteContact: builder.mutation({
      query: (contact_phone) => ({
        url: `/api/contacts/${encodeURIComponent(contact_phone)}`,
        method: "DELETE",
      }),
      invalidatesTags: (result, error, contact_phone) => [
        { type: "Contact", id: contact_phone },
        { type: "Contact", id: "LIST" },
        { type: "User" },
        { type: "Chat" },
        { type: "Friend" },
      ],
    }),
  }),
  overrideExisting: false,
});

export const {
  useGetContactsQuery,
  useSaveContactMutation,
  useDeleteContactMutation,
} = contactApi;
