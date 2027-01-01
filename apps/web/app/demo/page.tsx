import { Head, Panel, Jump } from "@/components/studio/ui";
export default function Demo() {
  return (
    <>
      <Head
        title="Guided tour"
        sub="Use Next above to follow nine steps through the workstation."
      />
      <Panel title="Before you begin">
        <p>
          Keep the local core running. Each step opens an actual workspace.
          Controls remain yours, including starting a virtual session and
          triggering a stop. Missing recordings can be explored with the
          explicitly synthetic route.
        </p>
        <Jump href="/docs">Installation guide</Jump>
      </Panel>
    </>
  );
}
