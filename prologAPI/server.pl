% server.pl
:- use_module(library(http/thread_httpd)).
:- use_module(library(http/http_dispatch)).
:- use_module(library(http/http_json)).
:- use_module(library(http/http_cors)).

% -----------------------
% Base de connaissances
% -----------------------

crime_type(assassinat).
crime_type(vol).
crime_type(escroquerie).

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

eyewitness_identification(mary, assassinat).

% -----------------------
% Règles de culpabilité
% -----------------------

is_guilty(S, vol) :-
    has_motive(S, vol),
    was_near_crime_scene(S, vol),
    has_fingerprint_on_weapon(S, vol).

is_guilty(S, assassinat) :-
    has_motive(S, assassinat),
    was_near_crime_scene(S, assassinat),
    (has_fingerprint_on_weapon(S, assassinat); eyewitness_identification(S, assassinat)).

% Escroquerie : Motif ET (Transaction bancaire OU fausse identité)
is_guilty(S, escroquerie) :-
    has_motive(S, escroquerie),
    (has_bank_transaction(S, escroquerie) ; owns_fake_identity(S, escroquerie)).

% -----------------------
% Explications
% -----------------------

explain(S, Crime, Result, JSON) :-
    (Crime = vol -> explain_vol(S, JSON);
     Crime = assassinat -> explain_assassinat(S, JSON);
     Crime = escroquerie -> explain_escroquerie(S, JSON);
     JSON = _{rule:"Unknown", facts_true:[], facts_false:[], reasoning:[]}).

% --- Vol ---
explain_vol(S, JSON) :-
    findall(F, (has_motive(S, vol), F="Motif présent"), TF1),
    findall(F, (was_near_crime_scene(S, vol), F="Présence sur la scène"), TF2),
    findall(F, (has_fingerprint_on_weapon(S, vol), F="Empreintes retrouvées"), TF3),
    append([TF1,TF2,TF3], FactsTrue),
    findall(F, (\+ has_motive(S, vol), F="Motif manquant"), FF1),
    findall(F, (\+ was_near_crime_scene(S, vol), F="Absence sur la scène"), FF2),
    findall(F, (\+ has_fingerprint_on_weapon(S, vol), F="Empreintes manquantes"), FF3),
    append([FF1,FF2,FF3], FactsFalse),
    JSON = _{
        rule:"Vol: motif + présence + empreintes",
        facts_true:FactsTrue,
        facts_false:FactsFalse,
        reasoning:["Vérification du motif","Vérification de la présence sur la scène","Vérification des empreintes"]
    }.

% --- Assassinat ---
explain_assassinat(S, JSON) :-
    findall(F, (has_motive(S, assassinat), F="Motif présent"), TF1),
    findall(F, (was_near_crime_scene(S, assassinat), F="Présence sur la scène"), TF2),
    findall(F, ((has_fingerprint_on_weapon(S, assassinat); eyewitness_identification(S, assassinat)), F="Empreintes ou témoin présent"), TF3),
    append([TF1,TF2,TF3], FactsTrue),
    findall(F, (\+ has_motive(S, assassinat), F="Motif manquant"), FF1),
    findall(F, (\+ was_near_crime_scene(S, assassinat), F="Absence sur la scène"), FF2),
    findall(F, (\+ has_fingerprint_on_weapon(S, assassinat), \+ eyewitness_identification(S, assassinat), F="Empreintes et témoin manquants"), FF3),
    append([FF1,FF2,FF3], FactsFalse),
    JSON = _{
        rule:"Assassinat: motif + présence + (empreintes OU témoin)",
        facts_true:FactsTrue,
        facts_false:FactsFalse,
        reasoning:["Vérification du motif","Vérification de la présence sur la scène","Vérification des empreintes ou témoin"]
    }.

% Explication Escroquerie
explain_escroquerie(S, JSON) :-
    facts_true_escroquerie(S, TrueFacts),
    facts_false_escroquerie(S, FalseFacts),
    JSON = _{
        rule: "Escroquerie : motif + (transaction bancaire ou fausse identité)",
        facts_true: TrueFacts,
        facts_false: FalseFacts,
        reasoning: [
            "Vérification du motif",
            "Vérification de la transaction bancaire ou fausse identité"
        ]
    }.

% Faits vrais
facts_true_escroquerie(S, Facts) :-
    findall(F, (
        has_motive(S, escroquerie) -> F = "Motif présent";
        has_bank_transaction(S, escroquerie) -> F = "Transaction bancaire présente";
        owns_fake_identity(S, escroquerie) -> F = "Fausse identité présente"
    ), Facts).

% Faits faux
facts_false_escroquerie(S, Facts) :-
    findall(F, (
        \+ has_motive(S, escroquerie) -> F = "Motif manquant";
        \+ has_bank_transaction(S, escroquerie), \+ owns_fake_identity(S, escroquerie) -> F = "Transaction bancaire et fausse identité manquantes"
    ), Facts).
        

% -----------------------
% API HTTP
% -----------------------

:- set_setting(http:cors, [*]).

:- http_handler(root(api/meta),  meta_handler,  [method(get)]).
:- http_handler(root(api/check), check_handler, [method(post)]).
:- http_handler(root(api),       options_handler, [method(options), prefix]).

meta_handler(Request) :-
    cors_enable(Request, [methods([get,post,options])]),
    findall(S,suspect(S),Suspects),
    findall(C,crime_type(C),Crimes),
    reply_json_dict(_{suspects:Suspects,crimes:Crimes}).

check_handler(Request) :-
    cors_enable(Request, [methods([get,post,options])]),
    http_read_json_dict(Request, DictIn),
    ( _{suspect:S0, crime:C0} :< DictIn ->
        atom_string(S,S0),
        atom_string(Crime,C0),
        ( \+ suspect(S) -> reply_json_dict(_{error:"Unknown suspect"},[status(400)]);
          \+ crime_type(Crime) -> reply_json_dict(_{error:"Unknown crime type"},[status(400)]);
          (is_guilty(S,Crime) -> Result="guilty"; Result="not_guilty")
        ),
        explain(S,Crime,Result,Explanation),
        reply_json_dict(_{result:Result,explanation:Explanation})
    ;
        reply_json_dict(_{error:"Bad request, expected JSON {suspect,crime}"},[status(400)])
    ).

options_handler(Request) :-
    cors_enable(Request,[methods([get,post,options])]),
    reply_json_dict(_{}).

server(Port) :-
    http_server(http_dispatch,[port(Port)]).

:- initialization(run, main).
run :-
    Port = 3001,
    format('Starting Prolog API on http://localhost:~w/~n',[Port]),
    http_server(http_dispatch,[port(Port)]),
    thread_get_message(_).
