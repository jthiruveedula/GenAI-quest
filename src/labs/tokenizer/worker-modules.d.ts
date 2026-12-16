/* vite/client types are not carried in src; declare the one query used. */
declare module "*?worker" {
  const WorkerCtor: new (options?: { name?: string }) => Worker;
  export default WorkerCtor;
}
