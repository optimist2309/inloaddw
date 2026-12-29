import { Downloader } from "./downloader";
import { ThemeToggle } from "./theme-toggle";

export default function Home() {
  return (
    <>
      <header className="flex justify-end px-4 pt-4 sm:px-6">
        <ThemeToggle />
      </header>
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 pt-6 pb-16">
        <h1 className="mb-9 text-center font-display text-[1.75rem] leading-tight text-balance sm:text-[2.75rem]">
          Save Instagram photos and reels
        </h1>
        <Downloader />
      </main>
      <footer className="px-4 pb-8 text-center text-sm">
        Only save things you made or have permission to use.
      </footer>
    </>
  );
}
