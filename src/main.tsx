import {createRoot} from 'react-dom/client';
import {registerSW} from 'virtual:pwa-register';
import App from '@/App.tsx';
import {PresenterView} from '@/components/PresenterView';
import {I18nProvider} from '@/i18n';
import '@/index.css';

registerSW({immediate: true});

const isPresenterRoute =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('view') === 'presenter';

createRoot(document.getElementById('root')!).render(
    <I18nProvider>
        {isPresenterRoute ? <PresenterView /> : <App />}
    </I18nProvider>
);
