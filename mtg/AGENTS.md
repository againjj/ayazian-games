# Magic: the Gathering Agent Instructions

This file contains instructions for work inside the `mtg/` game module.

- Read `mtg/code-summary.md` before changing this game module.
- `mtg/` owns Magic: the Gathering game-specific behavior.

## Development Guardrails

- Model state should be immutable and identity-aware. Concrete model classes should expose `update(...)` methods that behave like data-class `copy(...)`, but return `this` when unchanged. Reference fields should use object identity checks; scalar fields may use value equality.
- MTG game implementation code must preserve object identity when nothing changes: if a rule/action leaves a model value unchanged, reuse the existing object.
- Preserve physical card identity. Zone movement must operate on actual deck card instances. Serialized zones should use `deckCard(index)`.
- Enforce invariants at DSL/model construction boundaries. The DSL should reject illegal or incomplete states early.
- Keep the DSL type-safe and scoped. Follow the Kotlin type-safe builder pattern already used in `mtg/backend/src/main/kotlin/com/ayaziangames/mtg/dsl`; builders should have internal constructors/build methods, use `@MtgDsl`, and avoid exposing mutation paths outside the intended receiver scope.
- New DSL items need to be scoped as tightly as possible. Add new entrypoints, receiver functions, builder methods, and visible types only to the smallest DSL context where they are valid.
- Use single-assignment for declarative DSL fields.
- Keep model, state, and engine responsibilities separate. Model classes own immutable data shape and model-local helpers; state/DSL builders own construction and validation of representable states; the engine owns legal action validation and state transitions.
- Engine entries should be narrow, validated, and logged. `PlayerAction`s record only player-provided choices; derived `GameAction`s record object-targeted game effects with a controller, and `GameEvent`s apply meaningful non-action transitions. Successful player input should append the original `PlayerAction` followed by its derived entries, while forced work should log only game actions/events.
- New actions should be assumed invalid except in contexts where they are explicitly stated to be valid. If the valid context for an action is not mentioned in the request or existing rules, ask for clarification before implementing it.
- Grow rules by adding explicit command/model concepts, not ad hoc branches. Future Magic: the Gathering behavior should add small typed commands and model fields as needed, with tests describing the rule transition.
- Do not persist or expose derived Magic: the Gathering state as canonical state. Store canonical rule/action state, and derive presentation labels, availability, prompts, and summaries at the read/view/client layers.
