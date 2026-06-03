import "./globals.css";
import NavBar from "./components/NavBar";

export const metadata = {
  title: "DK-Studio",
  description: "Marketplace mobilier & bibliothèque 3D pour architectes",
};

export default function RootLayout({ children }) {
  return (
    <html lang="fr">
      <body>
        <NavBar />
        {children}
      </body>
    </html>
  );
}