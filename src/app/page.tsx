import RealEstateMortgageDashboard from "@/components/RealEstateMortgageDashboard";

export default function HomePage() {
  return (
    <main>
      <div className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-5xl px-6 py-4">
          <h1 className="text-xl font-bold text-slate-900">WealthLifecycle</h1>
          <p className="text-sm text-slate-500">Real Estate &amp; Mortgage dashboard (demo)</p>
        </div>
      </div>
      <RealEstateMortgageDashboard />
    </main>
  );
}
