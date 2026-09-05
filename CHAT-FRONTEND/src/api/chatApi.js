import { baseApi } from "./baseApi";


export const chatApi = baseApi.injectEndpoints({
    endpoints: (builder) => ({

        // DIRECT conversations only
        getConversations: builder.query({
            query: ({ archived } = {}) => ({
                url: "/conversation",
                method: "GET",
                params:
                    archived === undefined
                        ? undefined
                        : { archived },
            }),

            transformResponse: (response) =>
                Array.isArray(response?.conversations)
                    ? response.conversations
                    : [],

            providesTags: (result) => [
                { type: "Chat", id: "LIST" },

                ...(Array.isArray(result)
                    ? result.map((chat) => ({
                          type: "Chat",
                          id: chat.id,
                      }))
                    : []),
            ],
        }),


        // DIRECT + GROUP chats
        getChats: builder.query({
            query: ({ archived } = {}) => ({
                url: "/api/chats",
                method: "GET",
                params:
                    archived === undefined
                        ? undefined
                        : { archived },
            }),

            transformResponse: (response) =>
                Array.isArray(response?.chats)
                    ? response.chats
                    : [],

            providesTags: (result) => [
                { type: "Chat", id: "LIST" },

                ...(Array.isArray(result)
                    ? result.map((chat) => ({
                          type: "Chat",
                          id: chat.id,
                      }))
                    : []),
            ],
        }),


        getChatById: builder.query({
            query: (chatId) => ({
                url: `/api/chats/${chatId}`,
                method: "GET",
            }),

            providesTags: (result, error, chatId) => [
                {
                    type: "Chat",
                    id: chatId,
                },
            ],
        }),


        createDirectConversation: builder.mutation({
            query: (receiver) => ({
                url: "/conversation",
                method: "POST",

                body: {
                    receiver,
                },
            }),

            invalidatesTags: (result, error) =>
                error
                    ? []
                    : [
                          {
                              type: "Chat",
                              id: "LIST",
                          },
                      ],
        }),


        createGroupChat: builder.mutation({
            query: ({
                groupName,
                groupIcon = null,
                participantIds,
            }) => ({
                url: "/api/chats",
                method: "POST",

                body: {
                    chat_type: "GROUP",
                    group_name: groupName,

                    ...(groupIcon
                        ? { group_icon: groupIcon }
                        : {}),

                    participant_ids: participantIds,
                },
            }),

            invalidatesTags: (
                result,
                error
            ) => {
                if (error) {
                    return [];
                }

                return [
                    {
                        type: "Chat",
                        id: "LIST",
                    },
                ];
            },
        }),


        pinChat: builder.mutation({
            query: ({
                chatId,
                duration,
            }) => ({
                url: `/api/chats/${chatId}/pin`,
                method: "PATCH",
                body: {
                    duration,
                },
            }),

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
                        type: "Chat",
                        id: chatId,
                    },
                    {
                        type: "Chat",
                        id: "LIST",
                    },
                ];
            },
        }),


        unpinChat: builder.mutation({
            query: (chatId) => ({
                url: `/api/chats/${chatId}/unpin`,
                method: "PATCH",
            }),

            invalidatesTags: (
                result,
                error,
                chatId
            ) => {
                if (error) {
                    return [];
                }

                return [
                    {
                        type: "Chat",
                        id: chatId,
                    },
                    {
                        type: "Chat",
                        id: "LIST",
                    },
                ];
            },
        }),


        favouriteChat: builder.mutation({
            query: (chatId) => ({
                url: `/api/chats/${chatId}/favourite`,
                method: "PATCH",
            }),

            invalidatesTags: (result, error, chatId) => {
                if (error) return [];
                return [
                    { type: "Chat", id: chatId },
                    { type: "Chat", id: "LIST" },
                ];
            },
        }),


        unfavouriteChat: builder.mutation({
            query: (chatId) => ({
                url: `/api/chats/${chatId}/unfavourite`,
                method: "PATCH",
            }),

            invalidatesTags: (result, error, chatId) => {
                if (error) return [];
                return [
                    { type: "Chat", id: chatId },
                    { type: "Chat", id: "LIST" },
                ];
            },
        }),



        muteChat: builder.mutation({
            query: ({
                chatId,
                duration,
            }) => ({
                url: `/api/chats/${chatId}/mute`,
                method: "PATCH",

                body: {
                    duration,
                },
            }),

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
                        type: "Chat",
                        id: chatId,
                    },
                    {
                        type: "Chat",
                        id: "LIST",
                    },
                ];
            },
        }),


        unmuteChat: builder.mutation({
            query: (chatId) => ({
                url: `/api/chats/${chatId}/unmute`,
                method: "PATCH",
            }),

            invalidatesTags: (
                result,
                error,
                chatId
            ) => {
                if (error) {
                    return [];
                }

                return [
                    {
                        type: "Chat",
                        id: chatId,
                    },
                    {
                        type: "Chat",
                        id: "LIST",
                    },
                ];
            },
        }),


        archiveChat: builder.mutation({
            query: ({
                chatId,
                archived,
            }) => ({
                url: `/api/chats/${chatId}/archive`,
                method: "PATCH",

                body: {
                    archived,
                },
            }),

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
                        type: "Chat",
                        id: chatId,
                    },
                    {
                        type: "Chat",
                        id: "LIST",
                    },
                ];
            },
        }),


        getLatestMessage: builder.query({
            query: (chatId) => ({
                url: "/api/messages",
                method: "GET",

                params: {
                    chat_id: chatId,
                    limit: 1,
                    offset: 0,
                },
            }),

            transformResponse: (response) => {
                if (!Array.isArray(response)) {
                    return null;
                }

                return response[0] || null;
            },

            providesTags: (
                result,
                error,
                chatId
            ) => [
                {
                    type: "Message",
                    id: `LATEST-${chatId}`,
                },
            ],
        }),

        addGroupParticipant: builder.mutation({
            query: ({
                chatId,
                userId,
            }) => ({
                url: `/api/chats/${chatId}/participants`,
                method: "POST",
                body: {
                    user_id: userId,
                },
            }),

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
                        type: "Chat",
                        id: chatId,
                    },
                    {
                        type: "Chat",
                        id: "LIST",
                    },
                ];
            },
        }),

        removeGroupParticipant: builder.mutation({
            query: ({
                chatId,
                userId,
            }) => ({
                url:
                    `/api/chats/${chatId}` +
                    `/participants/${encodeURIComponent(userId)}`,

                method: "DELETE",
            }),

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
                        type: "Chat",
                        id: chatId,
                    },
                    {
                        type: "Chat",
                        id: "LIST",
                    },
                ];
            },
        }),

        updateGroupParticipantRole: builder.mutation({
            query: ({
                chatId,
                userId,
                role,
            }) => ({
                url:
                    `/api/chats/${chatId}` +
                    `/participants/${encodeURIComponent(userId)}/role`,

                method: "PATCH",

                body: {
                    role,
                },
            }),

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
                        type: "Chat",
                        id: chatId,
                    },
                    {
                        type: "Chat",
                        id: "LIST",
                    },
                ];
            },
        }),

        updateGroupMetadata: builder.mutation({
            query: ({
                chatId,
                groupName,
                groupIcon,
            }) => {
                const body = {};

                if (
                    groupName !==
                    undefined
                ) {
                    body.group_name =
                        groupName;
                }

                if (
                    groupIcon !==
                    undefined
                ) {
                    body.group_icon =
                        groupIcon;
                }

                return {
                    url: `/api/chats/${chatId}`,
                    method: "PATCH",
                    body,
                };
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
                        type: "Chat",
                        id: chatId,
                    },
                    {
                        type: "Chat",
                        id: "LIST",
                    },
                ];
            },
        }),

        updateGroupAddParticipantPermission: builder.mutation({
            query: ({ chatId, enabled }) => ({
                url: `/api/chats/${chatId}/permissions/add-participants`,
                method: "PATCH",
                body: { enabled },
            }),
            invalidatesTags: (result, error, { chatId }) =>
                error
                    ? []
                    : [
                          { type: "Chat", id: chatId },
                          { type: "Chat", id: "LIST" },
                      ],
        }),


        leaveGroupChat: builder.mutation({
            query: ({ chatId }) => ({
                url: `/api/chats/${chatId}/leave`,
                method: "POST",
            }),
            invalidatesTags: (result, error, { chatId }) => {
                if (error) {
                    return [];
                }
                return [
                    { type: "Chat", id: chatId },
                    { type: "Chat", id: "LIST" },
                ];
            },
        }),

        pinMessage: builder.mutation({
            query: ({ chatId, messageId, duration = "24h" }) => ({
                url: `/api/chats/${chatId}/messages/${messageId}/pin`,
                method: "POST",
                body: { duration },
            }),
            invalidatesTags: (result, error, { chatId }) => {
                if (error) return [];
                return [{ type: "PinnedMessages", id: chatId }];
            },
        }),

        unpinMessage: builder.mutation({
            query: ({ chatId, messageId }) => ({
                url: `/api/chats/${chatId}/messages/${messageId}/pin`,
                method: "DELETE",
            }),
            invalidatesTags: (result, error, { chatId }) => {
                if (error) return [];
                return [{ type: "PinnedMessages", id: chatId }];
            },
        }),

        getPinnedMessages: builder.query({
            query: (chatId) => ({
                url: `/api/chats/${chatId}/pinned-messages`,
                method: "GET",
            }),
            providesTags: (result, error, chatId) => [
                { type: "PinnedMessages", id: chatId },
            ],
        }),

        toggleStarMessage: builder.mutation({
            query: ({ messageId }) => ({
                url: `/api/messages/${messageId}/star`,
                method: "POST",
            }),
            invalidatesTags: (result, error) => (error ? [] : [{ type: "StarredMessages" }]),
        }),

        getStarredMessages: builder.query({
            query: () => ({
                url: "/api/messages/starred/all",
                method: "GET",
            }),
            providesTags: [{ type: "StarredMessages", id: "LIST" }],
        }),

        markChatAsRead: builder.mutation({
            query: ({ chatId, messageId }) => ({
                url: `/api/chats/${chatId}/read`,
                method: "PATCH",
                body: messageId ? { message_id: messageId } : {},
            }),
            async onQueryStarted({ chatId }, { dispatch, queryFulfilled }) {
                const patch1 = dispatch(
                    chatApi.util.updateQueryData("getChats", undefined, (draftChats) => {
                        if (Array.isArray(draftChats)) {
                            const target = draftChats.find(
                                (c) => Number(c.id) === Number(chatId)
                            );
                            if (target) {
                                target.unread_count = 0;
                                target.unreadCount = 0;
                            }
                        }
                    })
                );
                const patch2 = dispatch(
                    chatApi.util.updateQueryData("getChats", { archived: true }, (draftChats) => {
                        if (Array.isArray(draftChats)) {
                            const target = draftChats.find(
                                (c) => Number(c.id) === Number(chatId)
                            );
                            if (target) {
                                target.unread_count = 0;
                                target.unreadCount = 0;
                            }
                        }
                    })
                );
                try {
                    await queryFulfilled;
                } catch {
                    patch1.undo();
                    patch2.undo();
                }
            },
            invalidatesTags: (result, error, { chatId }) =>
                error
                    ? []
                    : [
                          { type: "Chat", id: chatId },
                          { type: "Chat", id: "LIST" },
                          { type: "Notification", id: "LIST" },
                          { type: "Notification", id: "UNREAD_COUNT" },
                      ],
        }),

        clearChat: builder.mutation({
            query: (chatId) => ({
                url: `/api/chats/${chatId}/clear`,
                method: "DELETE",
            }),
            invalidatesTags: (result, error, chatId) =>
                error
                    ? []
                    : [
                          { type: "Message", id: `CHAT-${chatId}` },
                          { type: "Message", id: `LATEST-${chatId}` },
                          { type: "Chat", id: chatId },
                          { type: "Chat", id: "LIST" },
                      ],
        }),


        deleteChat: builder.mutation({
            query: (chatId) => ({
                url: `/api/chats/${chatId}`,
                method: "DELETE",
            }),
            invalidatesTags: (result, error, chatId) =>
                error
                    ? []
                    : [
                          { type: "Message", id: `CHAT-${chatId}` },
                          { type: "Message", id: `LATEST-${chatId}` },
                          { type: "Chat", id: "LIST" },
                          { type: "Chat", id: chatId },
                      ],
        }),


        markChatAsUnread: builder.mutation({
            query: ({ chatId }) => ({
                url: `/api/chats/${chatId}/unread`,
                method: "PATCH",
            }),
            invalidatesTags: (result, error, { chatId }) =>
                error ? [] : [{ type: "Chat", id: chatId }, { type: "Chat", id: "LIST" }],
        }),
    }),
});


export const {
    useGetConversationsQuery,
    useGetChatsQuery,
    useGetChatByIdQuery,

    useCreateDirectConversationMutation,
    useCreateGroupChatMutation,
    useAddGroupParticipantMutation,
    useRemoveGroupParticipantMutation,
    useUpdateGroupParticipantRoleMutation,
    useUpdateGroupMetadataMutation,
    useUpdateGroupAddParticipantPermissionMutation,
    useLeaveGroupChatMutation,

    usePinChatMutation,
    useUnpinChatMutation,
    useFavouriteChatMutation,
    useUnfavouriteChatMutation,


    useMuteChatMutation,
    useUnmuteChatMutation,

    useArchiveChatMutation,

    useGetLatestMessageQuery,

    usePinMessageMutation,
    useUnpinMessageMutation,
    useGetPinnedMessagesQuery,

    useToggleStarMessageMutation,
    useGetStarredMessagesQuery,
    useMarkChatAsReadMutation,
    useMarkChatAsUnreadMutation,
    useClearChatMutation,
    useDeleteChatMutation,
} = chatApi;