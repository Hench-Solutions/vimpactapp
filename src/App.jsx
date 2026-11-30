import { BrowserRouter, Route, Routes } from "react-router-dom";

import Layout from "./components/layout/Layout";
import Login from "./pages/auth/Login";

import "./App.css";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<Login />} />
        {/* Every other address is resolved against the pages this user has. */}
        <Route path="*" element={<Layout />} />
      </Routes>
    </BrowserRouter>
  );
}
