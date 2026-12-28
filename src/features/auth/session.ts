import { createContext, useContext } from 'react';

export interface Member {
  name: string;
  joinedIds: string[];
  organizedIds: string[];
}

/** null — гість. До етапу входу інших значень у застосунку немає; тести підставляють свої. */
export const SessionContext = createContext<Member | null>(null);
export const useMember = () => useContext(SessionContext);
