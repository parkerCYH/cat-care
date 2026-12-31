import { useState } from "react";

export function useRegisterSW() {
    const needRefresh = useState(true);
    return { needRefresh, updateServiceWorker: async () => {} };
}
