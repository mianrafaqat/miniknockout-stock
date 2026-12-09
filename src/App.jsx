import React, { useEffect, useState } from "react";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { auth } from "./firebase/config";
import Login from "./components/Login";
import Dashboard from "./Dashboard";
import { DialogProvider } from "./components/DialogProvider";

export default function App() {
  const [user, setUser] = useState(undefined); // undefined = still checking

  useEffect(() => onAuthStateChanged(auth, setUser), []);

  if (user === undefined) return null;
  if (!user) return <Login />;
  return (
    <DialogProvider>
      <Dashboard user={user} onSignOut={() => signOut(auth)} />
    </DialogProvider>
  );
}
