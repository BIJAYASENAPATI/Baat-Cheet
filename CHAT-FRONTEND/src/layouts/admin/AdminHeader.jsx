import {
    useAuth,
} from "../../hooks/useAuth";


function AdminHeader({
    onMenuClick,
}) {

    const {
        user,
    } =
        useAuth();


    return (

        <header className="app-header">

            <div className="app-header-left">

                <button
                    type="button"
                    className="mobile-menu-button"
                    onClick={
                        onMenuClick
                    }
                    aria-label="Open navigation"
                >
                    ☰
                </button>


                <div>

                    <h1>
                        Administration
                    </h1>

                    <p>
                        Manage Baat-Cheet
                    </p>

                </div>

            </div>


            <div className="app-header-actions">

                <div className="header-profile">

                    <div className="header-avatar">

                        {
                            user?.display_name
                                ?.charAt(0)
                                ?.toUpperCase() ||
                            "A"
                        }

                    </div>


                    <div className="header-profile-text">

                        <strong>

                            {
                                user?.display_name ||
                                user?.username ||
                                "Administrator"
                            }

                        </strong>


                        <span>
                            SYSTEM_ADMIN
                        </span>

                    </div>

                </div>

            </div>

        </header>
    );
}


export default AdminHeader;
