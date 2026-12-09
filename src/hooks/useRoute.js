import { useEffect, useState } from "react";

// Route lives in the URL hash (#/<shopId>/<tab>[/<purchaseId>]) so the browser Back button steps through screens.
const readRoute = () => {
  const [, id, tab, editId] = window.location.hash.slice(1).split("/");
  return { shopId: id || null, activeTab: ["stock", "suppliers"].includes(tab) ? tab : "sales", editId: editId || null };
};

export function useRoute() {
  const [route, setRoute] = useState(readRoute);
  useEffect(() => {
    const onChange = () => setRoute(readRoute());
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
  }, []);
  return {
    ...route,
    setShopId: (id) => (window.location.hash = id ? `/${id}/sales` : "/"),
    setActiveTab: (tab) => (window.location.hash = `/${route.shopId}/${tab}`),
  };
}
