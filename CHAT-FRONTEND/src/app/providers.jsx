import { Provider } from "react-redux";
import { BrowserRouter } from "react-router-dom";
import { store } from "../store/store";
import SettingsBootstrap from "../components/settings/SettingsBootstrap";

export default function AppProviders({ children }) {
    return (
        <Provider store={store}>
            <SettingsBootstrap />
            <BrowserRouter>
                {children}
            </BrowserRouter>
        </Provider>
    );
}
