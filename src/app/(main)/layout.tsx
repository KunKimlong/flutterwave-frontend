import ClientNavBar from "../components/ClientNavBar";

export default function MainLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <ClientNavBar />
      <main className="flex-1">{children}</main>
    </>
  );
}
