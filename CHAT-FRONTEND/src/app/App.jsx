import AppRouter
    from "./router";

import AuthBootstrap
    from "./AuthBootstrap";

import CallOverlay
    from "../components/calls/CallOverlay";


function App() {

    return (

        <AuthBootstrap>

            <AppRouter />

            <CallOverlay />

        </AuthBootstrap>
    );
}


export default App;
