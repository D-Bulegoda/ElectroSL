import { SignalRContext } from './contexts';

export const SignalRProvider = ({ children }) => {
  return (
    <SignalRContext.Provider value={{}}>
      {children}
    </SignalRContext.Provider>
  );
};
