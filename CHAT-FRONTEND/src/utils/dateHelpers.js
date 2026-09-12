export const formatChatTimestamp = (
    value
) => {
    if (!value) {
        return "";
    }


    const date =
        new Date(value);


    if (
        Number.isNaN(
            date.getTime()
        )
    ) {
        return "";
    }


    const now =
        new Date();


    const startOfToday =
        new Date(
            now.getFullYear(),
            now.getMonth(),
            now.getDate()
        );


    const startOfDate =
        new Date(
            date.getFullYear(),
            date.getMonth(),
            date.getDate()
        );


    const difference =
        startOfToday.getTime() -
        startOfDate.getTime();


    const oneDay =
        24 * 60 * 60 * 1000;


    if (difference === 0) {
        return date.toLocaleTimeString(
            [],
            {
                hour: "2-digit",
                minute: "2-digit",
                hour12: true,
            }
        );
    }


    if (difference === oneDay) {
        return "Yesterday";
    }


    if (
        difference > oneDay &&
        difference < 7 * oneDay
    ) {
        return date.toLocaleDateString(
            [],
            {
                weekday: "short",
            }
        );
    }


    return date.toLocaleDateString(
        [],
        {
            day: "2-digit",
            month: "short",
        }
    );
};
