import { AppRoutes } from './routes';
import ErrorBoundary from './components/ErrorBoundary';
import ScenicBackground from './components/ScenicBackground';

export default function App() {
  return (
    <>
      <ScenicBackground />
      <ErrorBoundary>
        <AppRoutes />
      </ErrorBoundary>
    </>
  );
}
