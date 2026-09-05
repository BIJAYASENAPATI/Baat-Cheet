export const REPORT_DESCRIPTION_MAX_LENGTH = 2000;
export const REPORT_ADMIN_NOTE_MAX_LENGTH = 5000;

export const REPORT_REASONS = {
    FRAUD: "FRAUD",
    SCAM: "SCAM",
    SPAM: "SPAM",
    HARASSMENT: "HARASSMENT",
    ABUSE: "ABUSE",
    INAPPROPRIATE_CONTENT: "INAPPROPRIATE_CONTENT",
    IMPERSONATION: "IMPERSONATION",
    THREAT: "THREAT",
    OTHER: "OTHER",
};


export const REPORT_STATUSES = {
    PENDING: "PENDING",
    UNDER_REVIEW: "UNDER_REVIEW",
    RESOLVED: "RESOLVED",
    DISMISSED: "DISMISSED",
};


export const REPORT_REASON_OPTIONS = [
    {
        value: REPORT_REASONS.FRAUD,
        label: "Fraud",
    },
    {
        value: REPORT_REASONS.SCAM,
        label: "Scam",
    },
    {
        value: REPORT_REASONS.SPAM,
        label: "Spam",
    },
    {
        value: REPORT_REASONS.HARASSMENT,
        label: "Harassment",
    },
    {
        value: REPORT_REASONS.ABUSE,
        label: "Abuse",
    },
    {
        value: REPORT_REASONS.INAPPROPRIATE_CONTENT,
        label: "Inappropriate content",
    },
    {
        value: REPORT_REASONS.IMPERSONATION,
        label: "Impersonation",
    },
    {
        value: REPORT_REASONS.THREAT,
        label: "Threat",
    },
    {
        value: REPORT_REASONS.OTHER,
        label: "Other",
    },
];


export const REPORT_STATUS_OPTIONS = [
    {
        value: REPORT_STATUSES.PENDING,
        label: "Pending",
    },
    {
        value: REPORT_STATUSES.UNDER_REVIEW,
        label: "Under review",
    },
    {
        value: REPORT_STATUSES.RESOLVED,
        label: "Resolved",
    },
    {
        value: REPORT_STATUSES.DISMISSED,
        label: "Dismissed",
    },
];
