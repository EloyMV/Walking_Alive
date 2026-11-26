import { useContext } from 'react';
import { RoutesContext } from '../context/RoutesContext';

export default function useAdminRoutes() {
  const context = useContext(RoutesContext);
  if (!context) throw new Error('useAdminRoutes debe usarse dentro de <RoutesProvider>.');
  return context;
}
