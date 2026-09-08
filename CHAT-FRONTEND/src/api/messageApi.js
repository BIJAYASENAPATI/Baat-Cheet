import { baseApi } from "./baseApi";


export const messageApi = baseApi.injectEndpoints({
    endpoints: (builder) => ({

        getMessages: builder.query({
            query: ({
                chatId,
                limit = 50,
                offset = 0,
            }) => ({
                url: "/api/messages",
                method: "GET",

                params: {
                    chat_id: chatId,
                    limit,
                    offset,
                },
            }),

            transformResponse: (response) =>
                Array.isArray(response)
                    ? response
                    : [],

            providesTags: (
                result,
                error,
                { chatId }
            ) => [
                {
                    type: "Message",
                    id: `CHAT-${chatId}`,
                },

                ...(Array.isArray(result)
                    ? result.map((message) => ({
                          type: "Message",
                          id: message.id,
                      }))
                    : []),
            ],
        }),


        getMessageById: builder.query({
            query: (messageId) => ({
                url: `/api/messages/${messageId}`,
                method: "GET",
            }),

            providesTags: (
                result,
                error,
                messageId
            ) => [
                {
                    type: "Message",
                    id: messageId,
                },
            ],
        }),


        sendMessage: builder.mutation({
            query: ({
                chatId,
                type = "TEXT",
                content,
                replyToId = null,
                mentions = [],
            }) => ({
                url: "/api/messages",
                method: "POST",

                body: {
                    chat_id: chatId,
                    type,
                    content,
                    reply_to_id: replyToId,
                    mentions,
                },
            }),

            async onQueryStarted({ chatId, content, type }, { dispatch, queryFulfilled }) {
                const now = new Date().toISOString();
                const patch1 = dispatch(
                    baseApi.util.updateQueryData("getChats", undefined, (draftChats) => {
                        if (Array.isArray(draftChats)) {
                            const target = draftChats.find((c) => Number(c.id) === Number(chatId));
                            if (target) {
                                target.last_message_at = now;
                                target.updated_at = now;
                                target.last_message = {
                                    created_at: now,
                                    content: typeof content === "string" ? content : (type || "Message"),
                                    type: type || "TEXT",
                                };
                            }
                        }
                    })
                );
                try {
                    await queryFulfilled;
                } catch {
                    patch1.undo();
                }
            },

            invalidatesTags: (
                result,
                error,
                { chatId }
            ) => {
                if (error) {
                    return [];
                }

                return [
                    {
                        type: "Message",
                        id: `CHAT-${chatId}`,
                    },
                    {
                        type: "Message",
                        id: `LATEST-${chatId}`,
                    },
                    {
                        type: "Chat",
                        id: "LIST",
                    },
                    {
                        type: "Chat",
                        id: chatId,
                    },
                ];
            },
        }),


        uploadMessage: builder.mutation({
            query: ({
                chatId,
                file,
                replyToId = null,
                content = "",
            }) => {
                const formData = new FormData();

                formData.append("file", file);
                formData.append("chat_id", String(chatId));

                if (replyToId) {
                    formData.append("reply_to_id", String(replyToId));
                }

                if (content) {
                    formData.append("caption", String(content));
                }

                return {
                    url: "/api/messages/upload",
                    method: "POST",
                    body: formData,
                };
            },

            async onQueryStarted({ chatId, content }, { dispatch, queryFulfilled }) {
                const now = new Date().toISOString();
                const patch1 = dispatch(
                    baseApi.util.updateQueryData("getChats", undefined, (draftChats) => {
                        if (Array.isArray(draftChats)) {
                            const target = draftChats.find((c) => Number(c.id) === Number(chatId));
                            if (target) {
                                target.last_message_at = now;
                                target.updated_at = now;
                                target.last_message = {
                                    created_at: now,
                                    content: content || "Media",
                                    type: "IMAGE",
                                };
                            }
                        }
                    })
                );
                try {
                    await queryFulfilled;
                } catch {
                    patch1.undo();
                }
            },

            invalidatesTags: (
                result,
                error,
                { chatId }
            ) => {
                if (error) {
                    return [];
                }

                return [
                    {
                        type: "Message",
                        id: `CHAT-${chatId}`,
                    },
                    {
                        type: "Message",
                        id: `LATEST-${chatId}`,
                    },
                    {
                        type: "Chat",
                        id: "LIST",
                    },
                    {
                        type: "Chat",
                        id: chatId,
                    },
                ];
            },
        }),


        updateMessageStatus: builder.mutation({
            query: ({
                messageId,
                status,
            }) => ({
                url: `/api/messages/${messageId}/status`,
                method: "PATCH",

                body: {
                    status,
                },
            }),

            invalidatesTags: (
                result,
                error,
                { messageId }
            ) =>
                error
                    ? []
                    : [
                          {
                              type: "Message",
                              id: messageId,
                          },
                      ],
        }),


        deleteMessage: builder.mutation({
            query: ({
                messageId,
                chatId,
            }) => ({
                url: `/api/messages/${messageId}`,
                method: "DELETE",
            }),

            invalidatesTags: (
                result,
                error,
                { messageId, chatId }
            ) => {
                if (error) {
                    return [];
                }

                return [
                    {
                        type: "Message",
                        id: messageId,
                    },
                    {
                        type: "Message",
                        id: `CHAT-${chatId}`,
                    },
                    {
                        type: "Message",
                        id: `LATEST-${chatId}`,
                    },
                ];
            },
        }),


        reactToMessage: builder.mutation({
            query: ({
                messageId,
                emoji,
            }) => ({
                url: `/api/messages/${messageId}/react`,
                method: "POST",

                body: {
                    emoji,
                },
            }),

            invalidatesTags: (
                result,
                error,
                { messageId }
            ) =>
                error
                    ? []
                    : [
                          {
                              type: "Message",
                              id: messageId,
                          },
                      ],
        }),


        removeMessageReaction:
            builder.mutation({
                query: ({
                    messageId,
                }) => ({
                    url: `/api/messages/${messageId}/react`,
                    method: "DELETE",
                }),

                invalidatesTags: (
                    result,
                    error,
                    { messageId }
                ) =>
                    error
                        ? []
                        : [
                              {
                                  type: "Message",
                                  id: messageId,
                              },
                          ],
            }),
    }),
});


export const {
    useGetMessagesQuery,
    useLazyGetMessagesQuery,
    useGetMessageByIdQuery,

    useSendMessageMutation,
    useUploadMessageMutation,
    useUpdateMessageStatusMutation,
    useDeleteMessageMutation,

    useReactToMessageMutation,
    useRemoveMessageReactionMutation,
} = messageApi;
