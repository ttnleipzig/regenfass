import { For, Show, createMemo, createSignal, onCleanup, onMount } from "solid-js";
import { useNavigate } from "@solidjs/router";
// Namespace import: Kobalte's AlertDialog overwrites `Dialog.Content` on the shared root object.
import * as Dialog from "@kobalte/core/dialog";
import { Button, cn } from "@regenfass/brand";
import Search from "lucide-solid/icons/search";
import { searchDocs, type SearchEntry } from "../lib/search";

const LISTBOX_ID = "docs-search-results";

function optionId(index: number): string {
  return `${LISTBOX_ID}-${index}`;
}

function isMacPlatform(): boolean {
  if (typeof navigator === "undefined") return false;
  const nav = navigator as Navigator & { userAgentData?: { platform?: string } };
  return /mac/i.test(nav.userAgentData?.platform ?? nav.platform ?? "");
}

/** Header search button, Cmd+K / Ctrl+K shortcut and search dialog for the docs site. */
export function DocsSearch() {
  const navigate = useNavigate();
  const isMac = isMacPlatform();
  const [open, setOpen] = createSignal(false);
  const [query, setQuery] = createSignal("");
  const [active, setActive] = createSignal(0);
  let input: HTMLInputElement | undefined;
  let listbox: HTMLUListElement | undefined;
  // Element to refocus when the dialog closes.
  let returnFocus: HTMLElement | null = null;

  const results = createMemo(() => searchDocs(query()));

  const openDialog = (from: Element | null) => {
    returnFocus = from instanceof HTMLElement ? from : null;
    setQuery("");
    setActive(0);
    setOpen(true);
  };

  const updateQuery = (value: string) => {
    setQuery(value);
    setActive(0);
  };

  const moveActive = (step: number) => {
    const count = results().length;
    if (count === 0) return;
    const next = (active() + step + count) % count;
    setActive(next);
    listbox
      ?.querySelector(`#${optionId(next)}`)
      ?.scrollIntoView({ block: "nearest" });
  };

  const choose = (entry: SearchEntry) => {
    returnFocus = null;
    setOpen(false);
    navigate(entry.href);
    const hash = entry.href.split("#")[1];
    if (hash) {
      // Wait for the target page to render before scrolling to the heading.
      requestAnimationFrame(() => {
        document.getElementById(hash)?.scrollIntoView();
      });
    }
  };

  const onInputKeyDown = (event: KeyboardEvent) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      moveActive(1);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      moveActive(-1);
    } else if (event.key === "Enter") {
      const entry = results()[active()];
      if (entry) {
        event.preventDefault();
        choose(entry);
      }
    }
  };

  onMount(() => {
    const onShortcut = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== "k") return;
      if (!(isMac ? event.metaKey : event.ctrlKey)) return;
      event.preventDefault();
      if (open()) {
        setOpen(false);
      } else {
        openDialog(document.activeElement);
      }
    };
    document.addEventListener("keydown", onShortcut);
    onCleanup(() => document.removeEventListener("keydown", onShortcut));
  });

  return (
    <>
      <Button
        variant="ghost"
        size="icon"
        aria-label="Search documentation"
        onClick={(event: MouseEvent) => openDialog(event.currentTarget as Element)}
        class="text-foreground/80 hover:text-foreground md:w-auto md:gap-2 md:px-2"
      >
        <Search size={16} />
        <kbd
          aria-hidden="true"
          class="hidden md:inline rounded border border-border px-1.5 font-sans text-xs text-muted-foreground"
        >
          {isMac ? "⌘K" : "Ctrl K"}
        </kbd>
      </Button>

      <Dialog.Root open={open()} onOpenChange={setOpen}>
        <Dialog.Portal>
          <Dialog.Overlay class="fixed inset-0 z-50 bg-background/80" />
          <Dialog.Content
            class="fixed left-1/2 top-[15vh] z-50 flex w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 flex-col border border-border bg-background text-foreground shadow-lg rounded-lg"
            onOpenAutoFocus={(event: Event) => {
              event.preventDefault();
              input?.focus();
            }}
            onCloseAutoFocus={(event: Event) => {
              event.preventDefault();
              returnFocus?.focus();
              returnFocus = null;
            }}
          >
            <Dialog.Title class="sr-only">Search documentation</Dialog.Title>
            <div class="flex items-center gap-2 border-b border-border px-3">
              <Search size={16} class="shrink-0 text-muted-foreground" aria-hidden="true" />
              <input
                ref={input}
                type="text"
                role="combobox"
                aria-label="Search documentation"
                aria-autocomplete="list"
                aria-expanded="true"
                aria-controls={LISTBOX_ID}
                aria-activedescendant={
                  results().length > 0 ? optionId(active()) : undefined
                }
                placeholder="Search documentation…"
                autocomplete="off"
                spellcheck={false}
                value={query()}
                onInput={(event) => updateQuery(event.currentTarget.value)}
                onKeyDown={onInputKeyDown}
                class="h-12 w-full bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
              />
            </div>
            <ul
              ref={listbox}
              id={LISTBOX_ID}
              role="listbox"
              aria-label="Search results"
              class="max-h-80 overflow-y-auto p-2 empty:hidden"
            >
              <For each={results()}>
                {(entry, index) => (
                  <li
                    id={optionId(index())}
                    role="option"
                    aria-selected={index() === active()}
                    onMouseMove={() => setActive(index())}
                    onClick={() => choose(entry)}
                    class={cn(
                      "flex cursor-pointer flex-col rounded-md px-3 py-2 text-sm",
                      index() === active() && "bg-accent text-accent-foreground",
                    )}
                  >
                    <span class="font-medium">{entry.label}</span>
                    <Show when={entry.context}>
                      <span class="text-xs text-muted-foreground">{entry.context}</span>
                    </Show>
                  </li>
                )}
              </For>
            </ul>
            <Show when={results().length === 0}>
              <p class="px-4 py-6 text-center text-sm text-muted-foreground">
                No results for "{query().trim()}"
              </p>
            </Show>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}
