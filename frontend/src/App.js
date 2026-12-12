import "@/App.css";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { Show, SignIn, SignUp } from "@clerk/react";
import ClerkAuthProvider from "@/components/auth/ClerkAuthProvider";
import { Toaster } from "@/components/ui/sonner";
import Navbar from "@/components/Navbar";
import Home from "@/pages/Home";
import TripPage from "@/pages/TripPage";
import MyTrips from "@/pages/MyTrips";
import Connect from "@/pages/Connect";

const Protected = ({ children }) => (
  <>
    <Show when="signed-in">{children}</Show>
    <Show when="signed-out"><Navigate to="/sign-in" replace /></Show>
  </>
);

const AuthShell = ({ children }) => (
  <div className="min-h-[calc(100vh-64px)] heritage-bg flex items-center justify-center px-4 py-12">{children}</div>
);

function App() {
  return (
    <div className="App">
      <BrowserRouter>
        <ClerkAuthProvider>
          <Navbar />
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/trip/:id" element={<Protected><TripPage /></Protected>} />
            <Route path="/trips" element={<Protected><MyTrips /></Protected>} />
            <Route path="/connect" element={<Protected><Connect /></Protected>} />
            <Route path="/sign-in/*" element={<AuthShell><SignIn routing="path" path="/sign-in" signUpUrl="/sign-up" withSignUp /></AuthShell>} />
            <Route path="/sign-up/*" element={<AuthShell><SignUp routing="path" path="/sign-up" signInUrl="/sign-in" /></AuthShell>} />
          </Routes>
          <Toaster position="top-center" richColors />
        </ClerkAuthProvider>
      </BrowserRouter>
    </div>
  );
}

export default App;
