/** How many pictures wait at most, about half a second of them. */
const LINE = 15;

type Call = ((...args: unknown[]) => unknown) & { async: (...args: unknown[]) => void };
/** The part of koffi that the SDK uses to reach its C library. */
interface Koffi {
  load: (...args: unknown[]) => { func: (...definition: unknown[]) => Call };
}

/**
 * Changes how the SDK makes some of its calls into its C library. Has to run before the SDK is loaded.
 *
 * **A picture** goes in on a helper thread. The call for it waits when the pictures before aren't through yet, and
 * the library's own threads wait until the main thread has taken their results. The SDK makes that call on the
 * main thread, so on a busy computer each waited for the other, and the whole app stood still for good.
 *
 * **A session** only ends when no picture is on its way in. And because the app would crash if it closed while
 * the library's threads are still at work, this returns a function that waits until every session has ended.
 */
export function easeCalls(koffi: Koffi): () => Promise<void> {
  let sessions = 0;
  let whenOver: (() => void)[] = [];

  const load = koffi.load.bind(koffi);
  koffi.load = (...args) => {
    const library = load(...args);
    const func = library.func.bind(library);
    const line: unknown[][] = [];
    let sending: Promise<void> | null = null;

    library.func = (...definition) => {
      const call = func(...definition);
      const does = (what: string) => String(definition[0]).includes(`smartspectra_session_${what}(`);

      if (does('create')) {
        const create = (...args: unknown[]) => {
          const session = call(...args);
          if (session) sessions++;
          return session;
        };
        return Object.assign(create, { async: call.async });
      }

      if (does('send_frame')) {
        const next = () => {
          const picture = sending ? undefined : line.shift();
          if (!picture) return;
          sending = new Promise((done) => {
            call.async(...picture, () => {
              // Until here something has to hold on to the picture, or its memory would be given away.
              picture.length = 0;
              sending = null;
              done();
              next();
            });
          });
        };
        const send = (...picture: unknown[]) => {
          line.push(picture);
          if (line.length > LINE) line.shift();
          next();
          return 0;
        };
        return Object.assign(send, { async: call.async });
      }

      if (does('destroy')) {
        const destroy = call.async;
        call.async = (...args) => {
          const done = args.pop() as (...result: unknown[]) => void;
          const over = (...result: unknown[]) => {
            sessions--;
            done(...result);
            if (sessions > 0) return;
            for (const go of whenOver) go();
            whenOver = [];
          };
          line.length = 0;
          void Promise.resolve(sending).then(() => destroy(...args, over));
        };
      }
      return call;
    };
    return library;
  };

  return () => new Promise((done) => (sessions > 0 ? whenOver.push(done) : done()));
}
