(* OCaml 5 rival: effect handlers, one-shot continuations on heap fibers.
     rival      yield cost; cleanup of a dropped versus a discontinued continuation
     rival K    K fibers suspended on an effect for 700 ms, for an RSS sample *)
open Effect
open Effect.Deep

type _ Effect.t += Yield : unit Effect.t | Park : unit Effect.t

(* Handle [Park] by giving its continuation to [keep]. *)
let parking (keep : (unit, unit) continuation -> unit) body =
  match_with body ()
    { retc = (fun () -> ()); exnc = (fun _ -> ());
      effc = fun (type a) (e : a Effect.t) -> match e with
        | Park -> Some (fun (k : (a, unit) continuation) -> keep k)
        | _ -> None }

let round_robin mains =
  let q = Queue.create () in
  let spawn f = Queue.push (fun () ->
      match_with f ()
        { retc = (fun () -> ()); exnc = raise;
          effc = fun (type a) (e : a Effect.t) -> match e with
            | Yield -> Some (fun (k : (a, unit) continuation) -> Queue.push (fun () -> continue k ()) q)
            | _ -> None }) q in
  List.iter spawn mains;
  while not (Queue.is_empty q) do (Queue.pop q) () done

let () =
  if Array.length Sys.argv > 1 then begin
    let parked = ref [] in
    for _ = 1 to int_of_string Sys.argv.(1) do
      parking (fun k -> parked := Obj.repr k :: !parked) (fun () -> perform Park)
    done;
    Unix.sleepf 0.7;
    Printf.printf "%d\n" (List.length !parked)
  end else begin
    let n = 2_000_000 in
    let spin () = for _ = 1 to n do perform Yield done in
    let t = Unix.gettimeofday () in
    round_robin [spin; spin];
    Printf.printf "yield_ns %.1f\n" ((Unix.gettimeofday () -. t) *. 1e9 /. float (2 * n));
    let guarded flag () = Fun.protect ~finally:(fun () -> flag := true) (fun () -> perform Park) in
    let dropped = ref false and discontinued = ref false in
    parking (fun _ -> ()) (guarded dropped);
    Gc.full_major ();
    parking (fun k -> discontinue k Exit) (guarded discontinued);
    Printf.printf "finally dropped=%b discontinued=%b\n" !dropped !discontinued
  end
