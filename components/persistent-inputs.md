# Persistent Inputs

Automatically persist HTML form input values to `localStorage` and restore them when the page reloads.

| Param            | Value                 | Description                                                          |
| ---------------- | --------------------- | -------------------------------------------------------------------- |
| `component-name` | `"persistent-inputs"` | CONSTANT (`PersistentInputs.NAME`)                                   |
| `storage-key`    | `string`              | Custom `localStorage` key (`PersistentInputs.ATTRS.STORAGE_KEY`)     |
| `disabled`       | `boolean`             | Disable persistence when present (`PersistentInputs.ATTRS.DISABLED`) |

## Example

```html
<script src="https://cdn.jsdelivr.net/gh/iamogbz/oh-my-wcs@main/components/persistent-inputs.js"></script>

<persistent-inputs></persistent-inputs>

<!-- name attribute is required for input to be persisted -->
<input type="text" name="username" />
<input type="email" name="email" />

<textarea name="message"></textarea>

<select name="country">
  <option value="CA">Canada</option>
  <option value="US">United States</option>
</select>
```

## Custom Storage Key

By default, the component uses `PersistentInputs.NAME` as its storage key.

Specify a custom key using the `storage-key` attribute:

```html
<persistent-inputs storage-key="my-form-data"></persistent-inputs>
```

## Disable Persistence

Add the `disabled` attribute to prevent the component from initializing:

```html
<persistent-inputs disabled></persistent-inputs>
```

## Input Identification

Inputs are identified using the following priority:

1. `data-persist-id` — Explicit persistence identifier.
2. `id` — Element ID.
3. `name` — Element name, with an index when multiple elements share the same name and tag.
4. Generated identifier — Automatically assigned using `crypto.randomUUID()`.

### Explicit Identifiers

Use `data-persist-id` when an input does not have an ID or name, or when you want to explicitly control its persistence identity.

```html
<input type="text" data-persist-id="customer-name" />
```

## Supported Elements

- `<input>` — Supports input values, checkboxes and radio buttons.
- `<textarea>` — Supports text values.
- `<select>` — Supports single and multiple selections.

## JavaScript API

### Constants

| Constant                             | Value                 | Description                                  |
| ------------------------------------ | --------------------- | -------------------------------------------- |
| `PersistentInputs.NAME`              | `"persistent-inputs"` | Custom element name and default storage key. |
| `PersistentInputs.EVENTS.RESTORED`   | `"restored"`          | Event dispatched after restoration.          |
| `PersistentInputs.ATTRS.STORAGE_KEY` | `"storage-key"`       | Storage key attribute name.                  |
| `PersistentInputs.ATTRS.DISABLED`    | `"disabled"`          | Disabled attribute name.                     |

### Clear Persisted Values

Use the component's `clear()` method to remove its stored data.

```js
const persistence = document.querySelector(PersistentInputs.NAME);

persistence.clear();
```

Alternatively, remove the storage entry directly:

```js
localStorage.removeItem(PersistentInputs.NAME);
```

## Events

### `PersistentInputs.EVENTS.RESTORED`

Dispatched when the component finishes restoring saved values.

The event bubbles and provides the number of discovered input elements through `event.detail.count`.

```js
document
  .querySelector(PersistentInputs.NAME)
  .addEventListener(PersistentInputs.EVENTS.RESTORED, (event) => {
    console.log("Restored inputs:", event.detail.count);
  });
```

## Behaviour

- Automatically discovers inputs across the document, regardless of DOM hierarchy.
- Saves changes to `localStorage` on `input` and `change` events.
- Restores saved values after the page's `load` event.
- Detects dynamically added elements using `MutationObserver`.
- Supports checkbox, radio and multiple-select values.
- Supports custom storage namespaces.
- Requires no external dependencies or libraries.

**NOTE**: The component uses document-wide selectors and event listeners. Inputs inside shadow DOM are not automatically discovered. Password and hidden input values are also persisted, so avoid using the component for sensitive credentials or data. `localStorage` is accessible to JavaScript executing on the same origin.
