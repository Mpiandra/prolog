% server.pl
:- module(server, []).
:- use_module(library(http/thread_httpd)).
:- use_module(library(http/http_dispatch)).
:- use_module(library(http/http_json)).
:- use_module(library(http/http_cors)).   % pour CORS

% -----------------------
% Base de connaissances
% -----------------------

% Types de crime
crime_type(assassinat).
crime_type(vol).
crime_type(escroquerie).

% Faits
suspect(john).
suspect(mary).
suspect(alice).
suspect(bruno).
suspect(sophie).

has_motive(john, vol).
was_near_crime_scene(john, vol).
has_fingerprint_on_weapon(john, vol).

has_motive(mary, assassinat).
was_near_crime_scene(mary, assassinat).
has_fingerprint_on_weapon(mary, assassinat).

has_motive(alice, escroquerie).
has_bank_transaction(alice, escroquerie).

has_bank_transaction(bruno, escroquerie).
owns_fake_identity(sophie, escroquerie).

% -----------------------
% Règles (raisonnement)
% -----------------------

% Vol: on exige un motif + présence sur les lieux + empreintes (exemple simple)
is_guilty(Suspect, vol) :-
    has_motive(Suspect, vol),
    was_near_crime_scene(Suspect, vol),
    has_fingerprint_on_weapon(Suspect, vol).

% Assassinat: idem, avec possibilité de témoin à la place des empreintes
is_guilty(Suspect, assassinat) :-
    has_motive(Suspect, assassinat),
    was_near_crime_scene(Suspect, assassinat),
    ( has_fingerprint_on_weapon(Suspect, assassinat)
    ; eyewitness_identification(Suspect, assassinat)  % si tu ajoutes ce fait plus tard
    ).

% Escroquerie: ici on prend une variante "motif OU fausse identité", + transaction bancaire
is_guilty(Suspect, escroquerie) :-
    ( has_motive(Suspect, escroquerie)
    ; owns_fake_identity(Suspect, escroquerie)
    ),
    has_bank_transaction(Suspect, escroquerie).

% -----------------------
% API HTTP
% -----------------------

:- set_setting(http:cors, [*]).  % autoriser toutes origines (dev)

% Handlers
:- http_handler(root(api/meta),  meta_handler,  [method(get)]).
:- http_handler(root(api/check), check_handler, [method(post)]).
% Répondre aux pré-vols CORS (OPTIONS) sur tout le /api
:- http_handler(root(api),       options_handler, [method(options), prefix]).

% GET /api/meta  -> { suspects: [...], crimes: [...] }
meta_handler(Request) :-
    cors_enable(Request, [methods([get, post, options])]),
    findall(S, suspect(S), Suspects),
    findall(C, crime_type(C), Crimes),
    reply_json_dict(_{ suspects: Suspects, crimes: Crimes }).

% POST /api/check  { "suspect": "john", "crime": "vol" } -> { "result": "guilty" | "not_guilty" }
check_handler(Request) :-
    cors_enable(Request, [methods([get, post, options])]),
    http_read_json_dict(Request, DictIn),
    (   _{suspect:S0, crime:C0} :< DictIn
    ->  atom_string(S, S0),
        atom_string(Crime, C0),
        (   \+ suspect(S)
        ->  reply_json_dict(_{ error: "Unknown suspect" }, [status(400)])
        ;   \+ crime_type(Crime)
        ->  reply_json_dict(_{ error: "Unknown crime type" }, [status(400)])
        ;   (   is_guilty(S, Crime)
            ->  reply_json_dict(_{ result: "guilty" })
            ;   reply_json_dict(_{ result: "not_guilty" })
            )
        )
    ;   reply_json_dict(_{ error: "Bad request, expected JSON {suspect, crime}" }, [status(400)])
    ).

% OPTIONS /api/... (pré-vol CORS)
options_handler(Request) :-
    cors_enable(Request, [methods([get, post, options])]),
    reply_json_dict(_{}).  % 200 OK vide suffit pour le pré-vol

% Lancer le serveur
server(Port) :-
    http_server(http_dispatch, [port(Port)]).

:- initialization(run, main).

run :-
    Port = 3001,
    format('Starting Prolog API on http://localhost:~w/~n', [Port]),
    http_server(http_dispatch, [port(Port)]),
    thread_get_message(_).   % bloque le thread principal (évite la sortie immédiate)

