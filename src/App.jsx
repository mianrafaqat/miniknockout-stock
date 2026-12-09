import React, { useEffect, useState } from "react";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { auth } from "./firebase/config";
import { useRoute } from "./hooks/useRoute";
import { useShopStore } from "./hooks/useShopStore";
import Spinner from "./components/Spinner";
import Login from "./components/Login";
import Dashboard from "./Dashboard";
import { DialogProvider } from "./components/DialogProvider";

export default function App() {
  const [user, setUser] = useState(undefined); // undefined = still checking
  useEffect(() => onAuthStateChanged(auth, setUser), []);

  const nav = useRoute();
  const store = useShopStore(nav.shopId, user?.uid);

  // The only spinner: the brief sign-in check (index.html shows the same one before React starts).
  // Data never blocks the screen: it appears from the local cache, with a skeleton as the fallback.
  if (user === undefined) return <Spinner screen />;
  if (!user) return <Login />;
  return (
    <DialogProvider>
      <Dashboard user={user} onSignOut={() => signOut(auth)} nav={nav} store={store} />
    </DialogProvider>
  );
}
