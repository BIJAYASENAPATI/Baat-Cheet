import { normalizePhoneNumber } from "./userIdentity";
import { GROUP_ROLES } from "./groupConstants";

const normalizePhone = (value) => {
    return normalizePhoneNumber(value);
};


export const isGroupChat = (chat) =>
    chat?.chat_type === "GROUP";


export const canAddGroupParticipants = (
    metadata,
    currentUser
) => {
    if (!metadata) {
        return false;
    }

    const isSystemAdmin =
        currentUser?.system_role ===
        "SYSTEM_ADMIN";

    if (isSystemAdmin) {
        return true;
    }

    if (
        metadata.isCurrentUserAdmin
    ) {
        return true;
    }

    return (
        metadata.isCurrentUserMember &&
        metadata.membersCanAddParticipants
    );
};


export const isLastGroupAdmin = (
    metadata,
    participant
) => {
    if (
        !metadata ||
        !participant
    ) {
        return false;
    }

    const role =
        participant
            ?.ChatParticipant
            ?.role;

    return (
        role === GROUP_ROLES.ADMIN &&
        metadata.adminCount === 1 &&
        metadata.participantCount > 1
    );
};


export const canManageGroupRoles = (
    metadata,
    currentUser
) => {
    if (!metadata || !currentUser) {
        return false;
    }

    if (
        currentUser.system_role ===
        "SYSTEM_ADMIN"
    ) {
        return true;
    }

    return Boolean(
        metadata.isCurrentUserAdmin
    );
};


export const canChangeGroupParticipantRole = (
    metadata,
    currentUser,
    participant
) => {
    if (
        !metadata ||
        !currentUser ||
        !participant
    ) {
        return false;
    }

    if (
        !canManageGroupRoles(
            metadata,
            currentUser
        )
    ) {
        return false;
    }

    const currentPhone =
        normalizePhoneNumber(
            currentUser.phone_number
        );

    const targetPhone =
        normalizePhoneNumber(
            participant.phone_number
        );

    if (
        !currentPhone ||
        !targetPhone
    ) {
        return false;
    }

    // Backend forbids changing own role.
    if (
        currentPhone === targetPhone
    ) {
        return false;
    }

    return true;
};


export const canDemoteGroupAdmin = (
    metadata,
    participant
) => {
    if (
        !metadata ||
        !participant
    ) {
        return false;
    }

    const role =
        participant
            ?.ChatParticipant
            ?.role;

    if (
        role !== GROUP_ROLES.ADMIN
    ) {
        return false;
    }

    return !(
        metadata.adminCount === 1
    );
};


export const getGroupRoleLabel = (
    role
) => {
    switch (role) {
        case GROUP_ROLES.ADMIN:
            return "Admin";

        case GROUP_ROLES.MEMBER:
            return "Member";

        default:
            return "Unknown";
    }
};


export const canEditGroupMetadata = (
    metadata,
    currentUser
) => {
    if (
        !metadata ||
        !currentUser
    ) {
        return false;
    }

    if (
        currentUser.system_role ===
        "SYSTEM_ADMIN"
    ) {
        return true;
    }

    return Boolean(
        metadata.isCurrentUserAdmin
    );
};


export const canRemoveGroupParticipant = (
    metadata,
    currentUser,
    targetUser
) => {
    if (
        !metadata ||
        !currentUser ||
        !targetUser
    ) {
        return false;
    }

    const currentPhone =
        normalizePhoneNumber(
            currentUser.phone_number
        );

    const targetPhone =
        normalizePhoneNumber(
            targetUser.phone_number
        );

    const isSelf =
        Boolean(
            currentPhone &&
            targetPhone &&
            currentPhone ===
                targetPhone
        );

    if (isSelf) {
        return true;
    }

    if (
        currentUser.system_role ===
        "SYSTEM_ADMIN"
    ) {
        return true;
    }

    return Boolean(
        metadata.isCurrentUserAdmin
    );
};


export const getGroupMetadata = (
    chat,
    currentUserPhone
) => {
    if (!isGroupChat(chat)) {
        return null;
    }

    const rawParticipants =
        Array.isArray(chat?.participants)
            ? chat.participants
            : [];

    const activeParticipants = rawParticipants.filter(
        (participant) => !participant?.ChatParticipant?.is_left
    );

    const currentPhone =
        normalizePhone(
            currentUserPhone
        );

    const currentParticipant =
        rawParticipants.find(
            (participant) =>
                normalizePhone(
                    participant
                        ?.phone_number
                ) === currentPhone
        );

    const participantState =
        currentParticipant
            ?.ChatParticipant ||
        {};

    const admins =
        activeParticipants.filter(
            (participant) =>
                participant
                    ?.ChatParticipant
                    ?.role ===
                "GROUP_ADMIN"
        );

    return {
        id:
            chat?.id ?? null,

        name:
            chat?.group_name ||
            "Unnamed Group",

        icon:
            chat?.group_icon ||
            null,

        createdBy:
            chat?.created_by ||
            null,

        participants: activeParticipants,

        participantCount:
            activeParticipants.length,

        admins,

        adminCount:
            admins.length,

        membersCanAddParticipants:
            Boolean(
                chat
                    ?.members_can_add_participants
            ),

        currentUserRole:
            participantState
                ?.role ||
            null,

        isCurrentUserAdmin:
            participantState
                ?.role ===
            "GROUP_ADMIN",

        isCurrentUserMember:
            Boolean(
                currentParticipant && !participantState?.is_left
            ),

        currentParticipant,
    };
};


export const getGroupInitial = (
    groupName
) => {
    const value =
        String(
            groupName || ""
        ).trim();

    return value
        ? value
              .charAt(0)
              .toUpperCase()
        : "G";
};


export const getOtherParticipant = (
    chat,
    currentUserPhone
) => {
    if (!chat) {
        return null;
    }

    if (chat.other_participant && (!currentUserPhone || normalizePhone(chat.other_participant.phone_number) !== normalizePhone(currentUserPhone))) {
        return chat.other_participant;
    }

    const participants = Array.isArray(chat.participants)
        ? chat.participants
        : [];

    const currentPhone =
        normalizePhone(currentUserPhone);

    if (participants.length === 0) {
        return chat.other_participant || null;
    }

    if (participants.length === 1) {
        return participants[0];
    }

    return (
        participants.find(
            (participant) =>
                normalizePhone(
                    participant?.phone_number
                ) !== currentPhone
        ) || chat.other_participant || participants[0] || null
    );
};


export const isSelfChat = (
    chat,
    currentUserPhone
) => {
    if (!chat || chat.chat_type !== "DIRECT") {
        return false;
    }

    const participants = Array.isArray(chat.participants)
        ? chat.participants
        : [];

    if (participants.length === 0) {
        return false;
    }

    const currentPhone =
        normalizePhone(currentUserPhone);

    return participants.every(
        (participant) =>
            normalizePhone(
                participant?.phone_number
            ) === currentPhone
    );
};


export const getChatDisplayData = (
    chat,
    currentUser,
    contactsMap = {}
) => {
    if (!chat) {
        return {
            title: "Unknown Chat",
            avatar: null,
            avatarUrl: "",
            phoneNumber: "",
            subtitle: "",
            isGroup: false,
            isSelf: false,
            otherParticipant: null,
        };
    }


    if (chat.chat_type === "GROUP") {
        const participantCount = Array.isArray(chat.participants)
            ? chat.participants.length
            : 0;

        return {
            title:
                chat.group_name ||
                "Unnamed Group",

            avatar:
                chat.group_icon || null,

            avatarUrl:
                chat.group_icon || "",

            phoneNumber: "",

            subtitle:
                `${participantCount} members`,

            isGroup: true,

            isSelf: false,
            otherParticipant: null,
        };
    }


    const selfChat =
        isSelfChat(
            chat,
            currentUser?.phone_number
        );


    if (selfChat) {
        return {
            title:
                currentUser?.display_name
                    ? `${currentUser.display_name} (You)`
                    : "You",

            avatar:
                currentUser?.avatar_url || null,

            avatarUrl:
                currentUser?.avatar_url || "",

            phoneNumber:
                currentUser?.phone_number || "",

            subtitle:
                "Message yourself",

            isGroup: false,

            isSelf: true,
            otherParticipant: null,
        };
    }


    const other =
        getOtherParticipant(
            chat,
            currentUser?.phone_number
        );

    const savedName = (other?.phone_number && contactsMap?.[other.phone_number]) || other?.saved_name;

    return {
        title:
            savedName ||
            other?.display_name ||
            other?.phone_number ||
            "Unknown User",

        avatar:
            other?.avatar_url || null,

        avatarUrl:
            other?.avatar_url || "",

        phoneNumber:
            other?.phone_number || "",

        subtitle: "",

        isGroup: false,

        isSelf: false,
        otherParticipant: other,
    };
};


export const getCurrentParticipantSettings =
    (
        chat,
        currentUserPhone
    ) => {

        const participants =
            Array.isArray(
                chat?.participants
            )
                ? chat.participants
                : [];


        const normalizedCurrent =
            normalizePhone(
                currentUserPhone
            );


        const currentParticipant =
            participants.find(
                (participant) =>
                    normalizePhone(
                        participant
                            ?.phone_number
                    ) ===
                    normalizedCurrent
            );


        const settings =
            currentParticipant
                ?.ChatParticipant ||
            {};


        return {
            isPinned:
                Boolean(
                    settings.is_pinned
                ),

            isFavourite:
                Boolean(
                    settings.is_favourite
                ),

            pinnedUntil:
                settings.pinned_until ||
                null,

            isMuted:
                Boolean(
                    settings.is_muted
                ),

            muteUntil:
                settings.mute_until ||
                null,

            isArchived:
                Boolean(
                    settings.is_archived
                ),

            role:
                settings.role ||
                null,
        };
    };


export const getMessageLabel = (
    message,
    currentUser
) => {
    if (!message) {
        return "";
    }

    if (
        message.deleted_for_everyone
    ) {
        return "Deleted message";
    }

    const type = message.type || "";
    const content = message.content || message.text || "";

    if (type === "SYSTEM" || content.startsWith('{"action"')) {
        try {
            const data = typeof content === "string" ? JSON.parse(content) : content;
            const currentPhone = currentUser?.phone_number;

            const isActorSelf = data.actor && currentPhone && normalizePhoneNumber(data.actor) === normalizePhoneNumber(currentPhone);
            const isTargetSelf = data.target && currentPhone && normalizePhoneNumber(data.target) === normalizePhoneNumber(currentPhone);

            const actorName = isActorSelf ? "You" : (data.actor_name || data.actor || "Someone");
            const targetName = isTargetSelf ? "You" : (data.target_name || data.target || "Someone");

            switch (data.action) {
                case "ADD_PARTICIPANT":
                    if (isTargetSelf) return `${actorName} added you`;
                    return `${actorName} added ${targetName}`;
                case "REMOVE_PARTICIPANT":
                    if (isTargetSelf) return `${actorName} removed you`;
                    return `${actorName} removed ${targetName}`;
                case "LEAVE_GROUP":
                    return `${targetName} left`;
                case "MAKE_ADMIN":
                    if (isTargetSelf) return "You are now a group admin";
                    return `${targetName} is now a group admin`;
                case "DEMOTE_ADMIN":
                    if (isTargetSelf) return "You are no longer a group admin";
                    return `${targetName} is no longer a group admin`;
                case "CREATE_GROUP":
                    return `${actorName} created group "${data.group_name || ""}"`;
                case "FRIEND_REQUEST_ACCEPTED":
                    if (isTargetSelf) return `${actorName} accepted your friend request`;
                    if (isActorSelf) return `You accepted ${targetName}'s friend request`;
                    return "Connected as friends";
                default:
                    return "Connected as friends";
            }
        } catch {
            return "System notification";
        }
    }

    if (type === "CALL" || content.startsWith('{"callType"')) {
        try {
            const data = typeof content === "string" ? JSON.parse(content) : content;
            const isVideo = data?.callType === "VIDEO";
            const isOwn = isOwnMessage(message, currentUser);
            const isMissed = data?.status === "MISSED" || data?.status === "REJECTED";

            if (isMissed) {
                if (isOwn) {
                    return isVideo ? "📹 Video call" : "📞 Voice call";
                }
                return isVideo ? "📹 Missed video call" : "📞 Missed voice call";
            }
            return isVideo ? "📹 Video call" : "📞 Voice call";
        } catch {
            return "📞 Call";
        }
    }

    if (
        type === "LOCATION" ||
        (typeof content === "string" &&
            (content.startsWith('{"type":"location"') ||
                content.startsWith('{"type":"live_location"')))
    ) {
        if (typeof content === "string" && content.includes('"type":"live_location"')) {
            return "📍 Live location";
        }
        return "📍 Location";
    }

    if (
        type === "POLL" ||
        (typeof content === "string" &&
            (content.startsWith('{"type":"poll"') || content.includes('"type":"poll"'))) ||
        (typeof content === "object" && content?.type === "poll")
    ) {
        return "📊 Poll";
    }

    if (type === "IMAGE" || content.match(/\.(jpg|jpeg|png|gif|webp)/i)) {

        return "📷 Image";
    }

    if (type === "VIDEO" || content.match(/\.(mp4|webm|mov)/i)) {
        return "🎥 Video";
    }

    if (type === "AUDIO" || content.match(/\.(mp3|wav|ogg)/i)) {
        return "🎵 Audio";
    }

    if (type === "DOCUMENT" || content.match(/\.(pdf|doc|docx|txt)/i)) {
        return "📄 Document";
    }

    if (content.startsWith("http://") || content.startsWith("https://")) {
        if (content.includes("cloudinary") || content.includes("/upload/")) {
            return "📎 Attachment";
        }
    }

    return content || "Message";
};


export const getMessageSenderName = (
    message
) => {
    return (
        message?.sender?.display_name ||
        message?.sender?.phone_number ||
        message?.sender_id ||
        "Unknown user"
    );
};


export const getMessageSenderAvatar = (
    message
) => {
    return (
        message?.sender?.avatar_url ||
        null
    );
};


export const isOwnMessage = (
    message,
    currentUser
) => {
    if (!message) return false;

    let user = currentUser;
    if (!user || (!user.phone_number && !user.phoneNumber && !user.id && !user._id)) {
        try {
            const raw = localStorage.getItem("auth_user") || localStorage.getItem("user");
            if (raw) {
                const parsed = JSON.parse(raw);
                user = parsed?.user || parsed;
            }
        } catch {
            // ignore JSON parse error
        }
    }
    if (!user) return false;

    // 1. Normalized phone comparison (message.sender_id in Baat-Cheet is the user phone_number)
    const currentPhone = normalizePhoneNumber(
        user?.phone_number ||
        user?.phoneNumber ||
        user?.phone ||
        user?.id
    );

    const senderPhone = normalizePhoneNumber(
        message?.sender_id ||
        message?.sender?.phone_number ||
        message?.sender?.phoneNumber ||
        message?.sender_phone ||
        message?.senderPhone ||
        message?.sender?.id
    );

    if (currentPhone && senderPhone && currentPhone === senderPhone) {
        return true;
    }

    // 2. Direct string equality / digits match on phone number or ID
    const rawCurrent = String(user?.phone_number || user?.phoneNumber || user?.id || "").trim();
    const rawSender = String(message?.sender_id || message?.sender?.phone_number || message?.sender?.id || "").trim();

    if (rawCurrent && rawSender) {
        if (rawCurrent === rawSender) return true;
        const cleanCurrent = rawCurrent.replace(/\D/g, "");
        const cleanSender = rawSender.replace(/\D/g, "");
        if (
            cleanCurrent &&
            cleanSender &&
            (cleanCurrent === cleanSender ||
                (cleanCurrent.length >= 10 && cleanSender.length >= 10 && (cleanCurrent.endsWith(cleanSender) || cleanSender.endsWith(cleanCurrent))))
        ) {
            return true;
        }
    }

    // 3. Fallback direct IDs if integers/UUIDs
    const currentId = user?.id ?? user?._id ?? user?.userId;
    const senderId = message?.sender?.id ?? message?.sender?._id ?? message?.senderId;
    if (currentId != null && senderId != null && String(currentId) === String(senderId)) {
        return true;
    }

    return false;
};


export const getMessagePreviewData = (
    message,
    currentUser
) => {
    if (!message) {
        return {
            text: "No messages yet",
            mediaType: "EMPTY",
            showTick: false,
            tickStatus: "SENT",
            isDeleted: false,
        };
    }

    const isDeleted = Boolean(message.deleted_for_everyone);
    if (isDeleted) {
        return {
            text: "This message was deleted",
            mediaType: "DELETED",
            showTick: false,
            tickStatus: "SENT",
            isDeleted: true,
        };
    }

    const own = isOwnMessage(message, currentUser);
    const rawStatus = String(message.status || "").toUpperCase();
    let tickStatus = "SENT";
    if (rawStatus === "READ" || rawStatus === "SEEN") {
        tickStatus = "READ";
    } else if (rawStatus === "DELIVERED") {
        tickStatus = "DELIVERED";
    }

    const type = String(message.type || "").toUpperCase();
    const content = message.content || message.text || "";

    // System message
    if (type === "SYSTEM" || (typeof content === "string" && content.startsWith('{"action"'))) {
        const text = getMessageLabel(message, currentUser);
        return {
            text,
            mediaType: "SYSTEM",
            showTick: false,
            tickStatus,
            isDeleted: false,
        };
    }

    // Call message
    if (type === "CALL" || (typeof content === "string" && content.startsWith('{"callType"'))) {
        const text = getMessageLabel(message, currentUser);
        const isVideo = typeof content === "string" && content.includes('"callType":"VIDEO"');
        return {
            text,
            mediaType: "CALL",
            callType: isVideo ? "VIDEO" : "VOICE",
            showTick: false,
            tickStatus,
            isDeleted: false,
        };
    }

    // Location
    if (
        type === "LOCATION" ||
        (typeof content === "string" &&
            (content.startsWith('{"type":"location"') ||
                content.startsWith('{"type":"live_location"')))
    ) {
        const isLive = typeof content === "string" && content.includes('"type":"live_location"');
        return {
            text: isLive ? "Live location" : "Location",
            mediaType: "LOCATION",
            showTick: own,
            tickStatus,
            isDeleted: false,
        };
    }

    // Poll
    if (
        type === "POLL" ||
        (typeof content === "string" &&
            (content.startsWith('{"type":"poll"') || content.includes('"type":"poll"'))) ||
        (typeof content === "object" && content?.type === "poll")
    ) {
        return {
            text: "Poll",
            mediaType: "POLL",
            showTick: own,
            tickStatus,
            isDeleted: false,
        };
    }

    // Image / Photo
    if (type === "IMAGE" || (typeof content === "string" && content.match(/\.(jpg|jpeg|png|gif|webp)/i)) || message.media_type === "image") {
        const caption = message.caption || message.caption_text;
        return {
            text: caption ? `Photo: ${caption}` : "Photo",
            mediaType: "IMAGE",
            showTick: own,
            tickStatus,
            isDeleted: false,
        };
    }

    // Video
    if (type === "VIDEO" || (typeof content === "string" && content.match(/\.(mp4|webm|mov|mkv)/i)) || message.media_type === "video") {
        const caption = message.caption || message.caption_text;
        return {
            text: caption ? `Video: ${caption}` : "Video",
            mediaType: "VIDEO",
            showTick: own,
            tickStatus,
            isDeleted: false,
        };
    }

    // Audio
    if (type === "AUDIO" || type === "VOICE" || (typeof content === "string" && content.match(/\.(mp3|wav|ogg|m4a|aac)/i)) || message.media_type === "audio") {
        return {
            text: type === "VOICE" ? "Voice message" : "Audio",
            mediaType: "AUDIO",
            showTick: own,
            tickStatus,
            isDeleted: false,
        };
    }

    // Document / PDF
    if (type === "DOCUMENT" || type === "FILE" || (typeof content === "string" && content.match(/\.(pdf|doc|docx|txt|xls|xlsx|ppt|pptx|zip)/i))) {
        const fileName = message.file_name || message.fileName;
        return {
            text: fileName || (typeof content === "string" && content.match(/\.pdf/i) ? "PDF" : "Document"),
            mediaType: "DOCUMENT",
            showTick: own,
            tickStatus,
            isDeleted: false,
        };
    }

    // Sticker
    if (type === "STICKER") {
        return {
            text: "Sticker",
            mediaType: "STICKER",
            showTick: own,
            tickStatus,
            isDeleted: false,
        };
    }

    // Contact
    if (type === "CONTACT") {
        return {
            text: "Contact",
            mediaType: "CONTACT",
            showTick: own,
            tickStatus,
            isDeleted: false,
        };
    }

    // Standard text
    return {
        text: typeof content === "string" ? content : "Message",
        mediaType: "TEXT",
        showTick: own,
        tickStatus,
        isDeleted: false,
    };
};


export const getTypingText = (
    typingUserIds,
    chat,
    currentUser
) => {
    if (!typingUserIds || typingUserIds.length === 0) {
        return "";
    }

    if (chat?.chat_type !== "GROUP") {
        return "Typing...";
    }

    const participants = Array.isArray(chat?.participants)
        ? chat.participants
        : [];

    const names = typingUserIds.map((userId) => {
        const participant = participants.find(
            (p) =>
                normalizePhoneNumber(p?.phone_number || p?.user_id) ===
                normalizePhoneNumber(userId)
        );

        return (
            participant?.display_name ||
            participant?.phone_number ||
            userId
        );
    });

    if (names.length === 1) {
        return `${names[0]} is typing...`;
    }

    if (names.length === 2) {
        return `${names[0]} and ${names[1]} are typing...`;
    }

    if (names.length === 3) {
        return `${names[0]}, ${names[1]} and ${names[2]} are typing...`;
    }

    const remaining = names.length - 2;
    return `${names[0]}, ${names[1]} and ${remaining} others are typing...`;
};

export const isCallMessage = (message) => {
    if (!message) return false;
    if (message.type === "CALL" || message.message_type === "CALL" || message.content_type === "CALL") return true;
    if (Boolean(message.callType) || Boolean(message.call_id)) return true;
    if (typeof message.content === "string") {
        const c = message.content.trim();
        if (
            c.startsWith('{"callType"') ||
            c.startsWith('{"type":"CALL"') ||
            c.startsWith('{"action":"CALL"') ||
            c.includes('"callType"')
        ) {
            return true;
        }
    }
    return false;
};

export const isMessageCallOrSystem = (message) => {
    if (!message) return false;
    if (message.type === "SYSTEM" || message.message_type === "SYSTEM") return true;
    return isCallMessage(message);
};

export const formatLastSeen = (dateInput) => {
    if (!dateInput) return "";
    const date = new Date(dateInput);
    if (isNaN(date.getTime())) return "";

    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);

    if (diffMins < 1) {
        return "last seen just now";
    }

    const timeStr = date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit", hour12: true });

    // Check if same day
    const isToday =
        date.getDate() === now.getDate() &&
        date.getMonth() === now.getMonth() &&
        date.getFullYear() === now.getFullYear();

    if (isToday) {
        return `last seen today at ${timeStr}`;
    }

    // Check if yesterday
    const yesterday = new Date(now);
    yesterday.setDate(now.getDate() - 1);
    const isYesterday =
        date.getDate() === yesterday.getDate() &&
        date.getMonth() === yesterday.getMonth() &&
        date.getFullYear() === yesterday.getFullYear();

    if (isYesterday) {
        return `last seen yesterday at ${timeStr}`;
    }

    // Older
    const dateStr = date.toLocaleDateString([], { day: "numeric", month: "short" });
    return `last seen ${dateStr} at ${timeStr}`;
};

