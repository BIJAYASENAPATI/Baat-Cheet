import {
    useEffect,
    useMemo,
    useRef,
    useState,
} from "react";
import "./GroupDetailsPanel.css";

import {
    useNavigate,
} from "react-router-dom";

import {
    useAddGroupParticipantMutation,
    useRemoveGroupParticipantMutation,
    useUpdateGroupParticipantRoleMutation,
    useUpdateGroupMetadataMutation,
    useUpdateGroupAddParticipantPermissionMutation,
    useLeaveGroupChatMutation,
} from "../../api/chatApi";

import {
    useUploadGroupIconMutation,
} from "../../api/uploadApi";

import {
    useGetFriendRequestsQuery,
} from "../../api/friendRequestApi";

import {
    getSocket,
} from "../../socket/socketClient";

import {
    getFriendFromRequest,
} from "../../utils/friendship";

import {
    normalizePhoneNumber,
} from "../../utils/userIdentity";

import {
    getApiErrorMessage,
} from "../../utils/errorHelpers";

import {
    GROUP_ROLES,
} from "../../utils/groupConstants";

import {
    canAddGroupParticipants,
    canChangeGroupParticipantRole,
    canDemoteGroupAdmin,
    canEditGroupMetadata,
    canRemoveGroupParticipant,
    getGroupInitial,
    getGroupMetadata,
    isLastGroupAdmin,
} from "../../utils/chatHelpers";


const GROUP_ICON_TYPES = [
    "image/jpeg",
    "image/png",
    "image/webp",
];

const GROUP_ICON_MAX_SIZE = 5 * 1024 * 1024;


function GroupDetailsPanel({
    chat,
    currentUser,
    onClose,
}) {
    const navigate = useNavigate();

    const metadata =
        getGroupMetadata(
            chat,
            currentUser
                ?.phone_number
        );

    const canAdd =
        canAddGroupParticipants(
            metadata,
            currentUser
        );

    const canEditMetadata =
        canEditGroupMetadata(
            metadata,
            currentUser
        );

    const iconInputRef =
        useRef(null);
    const panelRef = useRef(null);

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (panelRef.current && !panelRef.current.contains(event.target)) {
                const isToggleTarget = event.target.closest(
                    ".chat-window-header-content, .header-more-dropdown, .header-more-menu-container"
                );
                if (!isToggleTarget && onClose) {
                    onClose();
                }
            }
        };

        const timer = setTimeout(() => {
            document.addEventListener("mousedown", handleClickOutside);
            document.addEventListener("touchstart", handleClickOutside);
        }, 100);

        return () => {
            clearTimeout(timer);
            document.removeEventListener("mousedown", handleClickOutside);
            document.removeEventListener("touchstart", handleClickOutside);
        };
    }, [onClose]);


    const [
        isAddOpen,
        setIsAddOpen,
    ] =
        useState(false);


    const [
        addingPhone,
        setAddingPhone,
    ] =
        useState(null);


    const [
        removingPhone,
        setRemovingPhone,
    ] =
        useState(null);


    const [
        changingRolePhone,
        setChangingRolePhone,
    ] =
        useState(null);


    const [
        participantError,
        setParticipantError,
    ] =
        useState("");


    const [
        leaveError,
        setLeaveError,
    ] =
        useState("");


    const [
        isRenaming,
        setIsRenaming,
    ] =
        useState(false);


    const [
        renameValue,
        setRenameValue,
    ] =
        useState(
            metadata?.name || ""
        );


    const [
        renameError,
        setRenameError,
    ] =
        useState("");


    const [
        iconError,
        setIconError,
    ] =
        useState("");


    const [
        selectedIcon,
        setSelectedIcon,
    ] =
        useState(null);


    const [
        iconPreviewUrl,
        setIconPreviewUrl,
    ] =
        useState(null);


    const [
        addGroupParticipant,
    ] =
        useAddGroupParticipantMutation();


    const [
        removeGroupParticipant,
    ] =
        useRemoveGroupParticipantMutation();


    const [
        updateGroupParticipantRole,
    ] =
        useUpdateGroupParticipantRoleMutation();


    const [
        updateGroupMetadata,
        {
            isLoading:
                isUpdatingMetadata,
        },
    ] =
        useUpdateGroupMetadataMutation();


    const [
        leaveGroupChat,
        {
            isLoading:
                isLeaving,
        },
    ] =
        useLeaveGroupChatMutation();


    const [
        uploadGroupIcon,
        {
            isLoading:
                isUploadingIcon,
        },
    ] =
        useUploadGroupIconMutation();


    useEffect(() => {
        setRenameValue(
            metadata?.name || ""
        );

        setIsRenaming(false);
        setRenameError("");
        setLeaveError("");

        setSelectedIcon(null);
        setIconPreviewUrl(null);
        setIconError("");

        if (iconInputRef.current) {
            iconInputRef.current.value = "";
        }

    }, [
        chat?.id,
        metadata?.name,
    ]);


    useEffect(() => {
        return () => {
            if (iconPreviewUrl) {
                URL.revokeObjectURL(
                    iconPreviewUrl
                );
            }
        };
    }, [iconPreviewUrl]);


    const [
        updateGroupAddParticipantPermission,
        {
            isLoading:
                isUpdatingPermission,
        },
    ] =
        useUpdateGroupAddParticipantPermissionMutation();


    const handleToggleAddPermission = async () => {
        if (!chat?.id || !canEditMetadata || isParticipantMutationRunning) return;
        setParticipantError("");
        try {
            await updateGroupAddParticipantPermission({
                chatId: chat.id,
                enabled: !metadata.membersCanAddParticipants,
            }).unwrap();
        } catch (err) {
            setParticipantError(
                getApiErrorMessage(err, "Unable to update add participant permission.")
            );
        }
    };


    const isParticipantMutationRunning =
        Boolean(
            addingPhone ||
            removingPhone ||
            changingRolePhone ||
            isUpdatingMetadata ||
            isUploadingIcon ||
            isUpdatingPermission ||
            isLeaving
        );



    const {
        currentData:
            acceptedRequests = [],

        isLoading:
            isLoadingFriends,

        isError:
            isFriendsError,
    } =
        useGetFriendRequestsQuery(
            {
                type: "all",
                status: "accepted",
            },
            {
                skip:
                    !isAddOpen ||
                    !canAdd,
            }
        );


    const addCandidates =
        useMemo(() => {
            if (!metadata) {
                return [];
            }

            const currentPhone =
                normalizePhoneNumber(
                    currentUser
                        ?.phone_number
                );

            const existingPhones =
                new Set(
                    metadata.participants
                        .map(
                            (participant) =>
                                normalizePhoneNumber(
                                    participant
                                        ?.phone_number
                                )
                        )
                        .filter(Boolean)
                );

            const unique =
                new Map();


            acceptedRequests.forEach(
                (request) => {
                    const friend =
                        getFriendFromRequest(
                            request,
                            currentUser
                                ?.phone_number
                        );

                    if (
                        !friend
                            ?.phone_number
                    ) {
                        return;
                    }


                    const normalizedPhone =
                        normalizePhoneNumber(
                            friend.phone_number
                        );


                    if (
                        !normalizedPhone ||
                        normalizedPhone ===
                            currentPhone ||
                        existingPhones.has(
                            normalizedPhone
                        )
                    ) {
                        return;
                    }


                    unique.set(
                        normalizedPhone,
                        friend
                    );
                }
            );


            return Array.from(
                unique.values()
            );
        }, [
            acceptedRequests,
            metadata,
            currentUser?.phone_number,
        ]);


    const isSoleAdmin =
        Boolean(
            metadata &&
            isLastGroupAdmin(
                metadata,
                {
                    phone_number:
                        currentUser?.phone_number,
                }
            ) &&
            metadata.participantCount > 1
        );


    const handleIconSelection =
        (event) => {
            const file =
                event.target
                    .files?.[0];

            setIconError("");


            if (!file) {
                return;
            }


            if (
                !GROUP_ICON_TYPES.includes(
                    file.type
                )
            ) {
                setIconError(
                    "Choose a JPEG, PNG, or WebP image."
                );

                event.target.value =
                    "";

                return;
            }


            if (
                file.size >
                GROUP_ICON_MAX_SIZE
            ) {
                setIconError(
                    "Group icon must be 5 MB or smaller."
                );

                event.target.value =
                    "";

                return;
            }


            setSelectedIcon(file);


            const preview =
                URL.createObjectURL(
                    file
                );

            setIconPreviewUrl(
                preview
            );
        };


    const handleSaveGroupIcon =
        async () => {
            if (
                !selectedIcon ||
                !chat?.id
            ) {
                return;
            }

            setIconError("");

            try {
                const uploadResponse =
                    await uploadGroupIcon(
                        selectedIcon
                    ).unwrap();

                const secureUrl =
                    uploadResponse?.url;

                if (!secureUrl) {
                    setIconError(
                        "Upload completed without an image URL."
                    );

                    return;
                }

                await updateGroupMetadata({
                    chatId:
                        chat.id,

                    groupIcon:
                        secureUrl,
                }).unwrap();

                setSelectedIcon(
                    null
                );

                setIconPreviewUrl(
                    null
                );

                if (
                    iconInputRef.current
                ) {
                    iconInputRef
                        .current
                        .value = "";
                }

            } catch (error) {
                setIconError(
                    getApiErrorMessage(
                        error,
                        "Unable to update group icon."
                    )
                );
            }
        };


    const handleRemoveGroupIcon =
        async () => {
            if (
                !chat?.id ||
                !metadata?.icon
            ) {
                return;
            }

            setIconError("");

            try {
                await updateGroupMetadata({
                    chatId:
                        chat.id,

                    groupIcon:
                        null,
                }).unwrap();

                setSelectedIcon(
                    null
                );

                setIconPreviewUrl(
                    null
                );

                if (
                    iconInputRef.current
                ) {
                    iconInputRef
                        .current
                        .value = "";
                }

            } catch (error) {
                setIconError(
                    getApiErrorMessage(
                        error,
                        "Unable to remove group icon."
                    )
                );
            }
        };


    const handleAddParticipant =
        async (user) => {
            if (
                !chat?.id ||
                !user?.phone_number ||
                isParticipantMutationRunning
            ) {
                return;
            }

            setParticipantError("");
            setAddingPhone(
                user.phone_number
            );

            try {
                await addGroupParticipant({
                    chatId:
                        chat.id,

                    userId:
                        user.phone_number,
                }).unwrap();

                setIsAddOpen(false);

            } catch (error) {
                setParticipantError(
                    getApiErrorMessage(
                        error,
                        "Unable to add participant."
                    )
                );
            } finally {
                setAddingPhone(null);
            }
        };


    const handleRemoveParticipant =
        async (participant) => {
            const userId =
                participant
                    ?.phone_number;

            if (
                !chat?.id ||
                !userId ||
                isParticipantMutationRunning
            ) {
                return;
            }

            setParticipantError("");
            setRemovingPhone(
                userId
            );

            try {
                await removeGroupParticipant({
                    chatId:
                        chat.id,

                    userId,
                }).unwrap();

            } catch (error) {
                setParticipantError(
                    getApiErrorMessage(
                        error,
                        "Unable to remove participant."
                    )
                );

            } finally {
                setRemovingPhone(
                    null
                );
            }
        };


    const handleRoleChange =
        async (
            participant,
            nextRole
        ) => {
            const userId =
                participant
                    ?.phone_number;

            if (
                !chat?.id ||
                !userId ||
                isParticipantMutationRunning
            ) {
                return;
            }

            if (
                nextRole !==
                    GROUP_ROLES.ADMIN &&
                nextRole !==
                    GROUP_ROLES.MEMBER
            ) {
                return;
            }

            setParticipantError("");
            setChangingRolePhone(
                userId
            );

            try {
                await updateGroupParticipantRole({
                    chatId:
                        chat.id,

                    userId,

                    role:
                        nextRole,
                }).unwrap();

            } catch (error) {
                setParticipantError(
                    getApiErrorMessage(
                        error,
                        "Unable to update participant role."
                    )
                );

            } finally {
                setChangingRolePhone(
                    null
                );
            }
        };


    const handleRenameGroup =
        async (event) => {
            event.preventDefault();

            const normalizedName =
                renameValue.trim();

            setRenameError("");

            if (!normalizedName) {
                setRenameError(
                    "Group name cannot be empty."
                );

                return;
            }

            if (
                normalizedName ===
                metadata.name
            ) {
                setIsRenaming(false);

                return;
            }

            try {
                await updateGroupMetadata({
                    chatId:
                        chat.id,

                    groupName:
                        normalizedName,
                }).unwrap();

                setIsRenaming(false);

            } catch (error) {
                setRenameError(
                    getApiErrorMessage(
                        error,
                        "Unable to rename group."
                    )
                );
            }
        };


    const handleLeaveGroup =
        async () => {
            if (
                !chat?.id ||
                isParticipantMutationRunning
            ) {
                return;
            }

            if (isSoleAdmin) {
                setLeaveError(
                    "Promote another member to group admin before leaving."
                );

                return;
            }

            const confirmed =
                window.confirm(
                    "Are you sure you want to leave this group?"
                );

            if (!confirmed) {
                return;
            }

            setLeaveError("");

            try {
                await leaveGroupChat({
                    chatId:
                        chat.id,
                }).unwrap();

                const socket =
                    getSocket();

                if (socket) {
                    socket.emit(
                        "leave",
                        {
                            chat_id:
                                chat.id,
                        }
                    );
                }

                if (onClose) {
                    onClose();
                }

                navigate("/chat");

            } catch (error) {
                setLeaveError(
                    getApiErrorMessage(
                        error,
                        "Unable to leave group."
                    )
                );
            }
        };


    if (!metadata) {
        return null;
    }

    const currentPhone =
        normalizePhoneNumber(
            currentUser?.phone_number
        );

    const isSystemAdmin =
        currentUser?.system_role ===
        "SYSTEM_ADMIN";


    return (
        <aside className="group-details-panel" ref={panelRef}>

            <div className="group-details-header">

                <h2>
                    Group info
                </h2>

                <button
                    type="button"
                    className="group-details-close-btn"
                    onClick={onClose}
                    aria-label="Close group information"
                    title="Close group info"
                >
                    ✕
                </button>

            </div>


            <div className="group-details-identity">

                <div className="group-icon-editor">

                    <div className="group-details-avatar">

                        {iconPreviewUrl ? (
                            <img
                                src={
                                    iconPreviewUrl
                                }
                                alt="New group icon preview"
                            />
                        ) : metadata.icon ? (
                            <img
                                src={
                                    metadata.icon
                                }
                                alt=""
                            />
                        ) : (
                            <span>
                                {
                                    getGroupInitial(
                                        metadata.name
                                    )
                                }
                            </span>
                        )}

                    </div>

                    {canEditMetadata && (
                        <>
                            <input
                                ref={
                                    iconInputRef
                                }
                                id="group-icon-file-input"
                                name="groupIcon"
                                type="file"
                                accept="image/jpeg,image/png,image/webp"
                                hidden
                                onChange={
                                    handleIconSelection
                                }
                            />

                            {!selectedIcon && (
                                <button
                                    type="button"
                                    className="group-icon-change-btn"
                                    disabled={
                                        isUploadingIcon ||
                                        isUpdatingMetadata
                                    }
                                    onClick={() =>
                                        iconInputRef
                                            .current
                                            ?.click()
                                    }
                                >
                                    Change icon
                                </button>
                            )}

                            {selectedIcon && (
                                <div className="group-icon-actions">

                                    <button
                                        type="button"
                                        disabled={
                                            isUploadingIcon ||
                                            isUpdatingMetadata
                                        }
                                        onClick={
                                            handleSaveGroupIcon
                                        }
                                    >
                                        {isUploadingIcon
                                            ? "Uploading..."
                                            : isUpdatingMetadata
                                            ? "Saving..."
                                            : "Save icon"}
                                    </button>

                                    <button
                                        type="button"
                                        disabled={
                                            isUploadingIcon ||
                                            isUpdatingMetadata
                                        }
                                        onClick={() => {
                                            setSelectedIcon(
                                                null
                                            );

                                            setIconPreviewUrl(
                                                null
                                            );

                                            if (
                                                iconInputRef.current
                                            ) {
                                                iconInputRef
                                                    .current
                                                    .value =
                                                    "";
                                            }
                                        }}
                                    >
                                        Cancel
                                    </button>

                                </div>
                            )}

                            {metadata.icon &&
                                !selectedIcon && (
                                    <button
                                        type="button"
                                        className="group-icon-remove"
                                        disabled={
                                            isUploadingIcon ||
                                            isUpdatingMetadata
                                        }
                                        onClick={
                                            handleRemoveGroupIcon
                                        }
                                    >
                                        Remove icon
                                    </button>
                                )}
                        </>
                    )}

                    {iconError && (
                        <p
                            className="group-icon-error"
                            role="alert"
                        >
                            {iconError}
                        </p>
                    )}

                </div>


                {!isRenaming ? (
                    <div className="group-name-display">

                        <h3>
                            {metadata.name}
                        </h3>

                        {canEditMetadata && (
                            <button
                                type="button"
                                className="group-name-edit-btn"
                                title="Edit group name"
                                onClick={() => {
                                    setRenameValue(
                                        metadata.name
                                    );

                                    setRenameError(
                                        ""
                                    );

                                    setIsRenaming(
                                        true
                                    );
                                }}
                            >
                                ✏️ Edit
                            </button>
                        )}

                    </div>
                ) : (
                    <form
                        className="group-rename-form"
                        onSubmit={
                            handleRenameGroup
                        }
                    >

                        <input
                            id="group-rename-input"
                            name="groupRename"
                            type="text"
                            value={
                                renameValue
                            }
                            onChange={(
                                event
                            ) =>
                                setRenameValue(
                                    event
                                        .target
                                        .value
                                )
                            }
                            disabled={
                                isUpdatingMetadata
                            }
                            autoFocus
                            autoComplete="off"
                        />

                        <div className="group-rename-actions">

                            <button
                                type="button"
                                disabled={
                                    isUpdatingMetadata
                                }
                                onClick={() => {
                                    setRenameValue(
                                        metadata.name
                                    );

                                    setRenameError(
                                        ""
                                    );

                                    setIsRenaming(
                                        false
                                    );
                                }}
                            >
                                Cancel
                            </button>

                            <button
                                type="submit"
                                disabled={
                                    isUpdatingMetadata ||
                                    !renameValue.trim()
                                }
                            >
                                {isUpdatingMetadata
                                    ? "Saving..."
                                    : "Save"}
                            </button>

                        </div>

                        {renameError && (
                            <p
                                className="group-rename-error"
                                role="alert"
                            >
                                {renameError}
                            </p>
                        )}

                    </form>
                )}


                <p>
                    {
                        metadata.participantCount
                    }{" "}
                    members
                </p>

            </div>


            <div className="group-details-section">

                <div className="group-details-section-title">

                    <div>
                        <strong>
                            Participants
                        </strong>

                        <span>
                            {
                                metadata.participantCount
                            }
                        </span>
                    </div>

                    {canAdd && (
                        <button
                            type="button"
                            className="group-add-button"
                            onClick={() => {
                                setParticipantError("");

                                setIsAddOpen(
                                    (current) =>
                                        !current
                                );
                            }}
                        >
                            {isAddOpen
                                ? "Cancel"
                                : "+ Add"}
                        </button>
                    )}

                </div>


                {participantError && (
                    <div
                        className="group-participant-error"
                        role="alert"
                    >
                        {participantError}
                    </div>
                )}


                {isAddOpen && canAdd && (
                    <div className="group-add-participant">

                        <h4>
                            Add participant
                        </h4>


                        {isLoadingFriends && (
                            <p className="group-add-status">
                                Loading friends...
                            </p>
                        )}


                        {isFriendsError && (
                            <p className="group-add-status group-add-error">
                                Unable to load friends.
                            </p>
                        )}


                        {!isLoadingFriends &&
                            !isFriendsError &&
                            addCandidates.length ===
                                0 && (
                                <p className="group-add-status">
                                    No friends available to add.
                                </p>
                            )}


                        {addCandidates.map(
                            (friend) => {
                                const isAdding =
                                    addingPhone ===
                                    friend.phone_number;

                                return (
                                    <div
                                        key={
                                            friend.phone_number
                                        }
                                        className="group-add-candidate"
                                    >

                                        <div className="group-member-avatar">

                                            {friend.avatar_url ? (
                                                <img
                                                    src={
                                                        friend.avatar_url
                                                    }
                                                    alt=""
                                                />
                                            ) : (
                                                <span>
                                                    {friend
                                                        ?.display_name
                                                        ?.charAt(
                                                            0
                                                        )
                                                        ?.toUpperCase() ||
                                                        "?"}
                                                </span>
                                            )}

                                        </div>


                                        <div className="group-member-info">

                                            <strong>
                                                {friend.display_name ||
                                                    friend.phone_number}
                                            </strong>

                                            <span>
                                                {
                                                    friend.phone_number
                                                }
                                            </span>

                                        </div>


                                        <button
                                            type="button"
                                            className="group-candidate-add-btn"
                                            disabled={
                                                isParticipantMutationRunning
                                            }
                                            onClick={() =>
                                                handleAddParticipant(
                                                    friend
                                                )
                                            }
                                        >
                                            {isAdding
                                                ? "Adding..."
                                                : "Add"}
                                        </button>

                                    </div>
                                );
                            }
                        )}

                    </div>
                )}


                <div className="group-member-list">

                    {metadata.participants.map(
                        (participant) => {

                            const role =
                                participant
                                    ?.ChatParticipant
                                    ?.role;

                            const participantPhone =
                                normalizePhoneNumber(
                                    participant?.phone_number
                                );

                            const isCurrentUser =
                                Boolean(
                                    participantPhone &&
                                    currentPhone &&
                                    participantPhone ===
                                    currentPhone
                                );

                            const lastAdmin =
                                isLastGroupAdmin(
                                    metadata,
                                    participant
                                );

                            const canRemove =
                                !isCurrentUser &&
                                !lastAdmin &&
                                canRemoveGroupParticipant(
                                    metadata,
                                    currentUser,
                                    participant
                                );

                            const isRemoving =
                                removingPhone ===
                                participant.phone_number;


                            const canChangeRole =
                                canChangeGroupParticipantRole(
                                    metadata,
                                    currentUser,
                                    participant
                                );


                            const isAdmin =
                                role ===
                                GROUP_ROLES.ADMIN;


                            const isMember =
                                role ===
                                GROUP_ROLES.MEMBER;


                            const canDemote =
                                isAdmin &&
                                canChangeRole &&
                                canDemoteGroupAdmin(
                                    metadata,
                                    participant
                                );


                            const canPromote =
                                isMember &&
                                canChangeRole;


                            const isChangingRole =
                                changingRolePhone ===
                                participant.phone_number;


                            return (
                                <div
                                    key={
                                        participant.phone_number
                                    }
                                    className="group-member-row"
                                >

                                    <div className="group-member-avatar">

                                        {participant.avatar_url ? (
                                            <img
                                                src={
                                                    participant.avatar_url
                                                }
                                                alt=""
                                            />
                                        ) : (
                                            <span>
                                                {
                                                    participant
                                                        ?.display_name
                                                        ?.charAt(
                                                            0
                                                        )
                                                        ?.toUpperCase() ||
                                                    "?"
                                                }
                                            </span>
                                        )}

                                    </div>


                                    <div className="group-member-info">

                                        <strong>
                                            {
                                                participant.display_name ||
                                                participant.phone_number
                                            }

                                            {isCurrentUser &&
                                                " (You)"}
                                        </strong>

                                        <span>
                                            {
                                                participant.phone_number
                                            }
                                        </span>

                                    </div>


                                    <div className="group-member-actions">

                                        {isAdmin && (
                                            <span className="group-role-badge">
                                                Admin
                                            </span>
                                        )}


                                        {canPromote && (
                                            <button
                                                type="button"
                                                className="group-role-action"
                                                disabled={
                                                    isParticipantMutationRunning
                                                }
                                                onClick={() =>
                                                    handleRoleChange(
                                                        participant,
                                                        GROUP_ROLES.ADMIN
                                                    )
                                                }
                                            >
                                                {isChangingRole
                                                    ? "Promoting..."
                                                    : "Make Admin"}
                                            </button>
                                        )}


                                        {canDemote && (
                                            <button
                                                type="button"
                                                className="group-role-action"
                                                disabled={
                                                    isParticipantMutationRunning
                                                }
                                                onClick={() =>
                                                    handleRoleChange(
                                                        participant,
                                                        GROUP_ROLES.MEMBER
                                                    )
                                                }
                                            >
                                                {isChangingRole
                                                    ? "Updating..."
                                                    : "Remove Admin"}
                                            </button>
                                        )}


                                        {canRemove && (
                                            <button
                                                type="button"
                                                className="group-remove-button"
                                                disabled={
                                                    isParticipantMutationRunning
                                                }
                                                onClick={() =>
                                                    handleRemoveParticipant(
                                                        participant
                                                    )
                                                }
                                                aria-label={`Remove ${
                                                    participant.display_name ||
                                                    participant.phone_number
                                                }`}
                                            >
                                                {isRemoving
                                                    ? "Removing..."
                                                    : "Remove"}
                                            </button>
                                        )}

                                    </div>

                                </div>
                            );
                        }
                    )}

                </div>

            </div>


            <div className="group-details-section">

                <div className="group-permission-row">
                    <span>
                        Members can add participants
                    </span>
                    {canEditMetadata ? (
                        <button
                            type="button"
                            className={`group-permission-toggle-btn ${
                                metadata.membersCanAddParticipants
                                    ? "enabled"
                                    : "disabled"
                            }`}
                            disabled={isParticipantMutationRunning}
                            onClick={handleToggleAddPermission}
                            title="Click to toggle member permission to add participants"
                        >
                            {isUpdatingPermission
                                ? "Saving..."
                                : metadata.membersCanAddParticipants
                                ? "Yes"
                                : "No"}
                        </button>
                    ) : (
                        <strong>
                            {metadata.membersCanAddParticipants
                                ? "Yes"
                                : "No"}
                        </strong>
                    )}
                </div>



                <div className="group-permission-row">

                    <span>
                        Your role
                    </span>

                    <strong>
                        {metadata.isCurrentUserAdmin
                            ? "Group admin"
                            : "Group member"}
                        {isSystemAdmin && " (System Admin)"}
                    </strong>

                </div>

            </div>


            <div className="group-details-section group-leave-section">

                {isSoleAdmin && (
                    <p className="group-leave-notice">
                        You are the only group admin. Promote another member before leaving.
                    </p>
                )}

                {leaveError && (
                    <div
                        className="group-participant-error"
                        role="alert"
                    >
                        {leaveError}
                    </div>
                )}

                <button
                    type="button"
                    className="group-leave-button"
                    disabled={
                        isSoleAdmin ||
                        isParticipantMutationRunning
                    }
                    onClick={
                        handleLeaveGroup
                    }
                >
                    {isLeaving
                        ? "Leaving group..."
                        : "Leave Group"}
                </button>

            </div>

        </aside>
    );
}


export default GroupDetailsPanel;
