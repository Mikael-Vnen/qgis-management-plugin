const labels = {
  addCondition: 'Add condition',
  addGroup: 'Add group',
  all: 'All conditions (AND)',
  any: 'Any condition (OR)',
  chooseField: 'Select a field…',
  conditions: 'Conditions',
  compareValue: 'Compare with',
  equals: 'equals',
  field: 'Field',
  isEmpty: 'is empty',
  isNull: 'is NULL',
  isNullOrEmpty: 'is NULL or empty',
  match: 'Match',
  operator: 'Operator',
  removeCondition: 'Remove condition',
  removeGroup: 'Remove group',
}


function ConditionRow({ condition, fields, ValueInput, onAction }) {

  function update(key, value) {
    onAction({
      type: 'UPDATE_CONDITION',
      id: condition.id,
      key,
      value,
    })
  }

  return (
    <>
      <label>
        {labels.field}{' '}
        <select
          value={condition.sourceField}
          onChange={e => update('sourceField', e.target.value)}
        >
          <option value="">{labels.chooseField}</option>

          {fields.map(field => (
            <option key={field.name} value={field.name}>
              {field.name}
            </option>
          ))}
        </select>
      </label>{' '}

      <label>
        {labels.operator}{' '}
        <select
          value={condition.operator}
          onChange={e => update('operator', e.target.value)}
        >
          <option value="equals">{labels.equals}</option>
          <option value="is_null">{labels.isNull}</option>
          <option value="is_empty">{labels.isEmpty}</option>
          <option value="is_null_or_empty">{labels.isNullOrEmpty}</option>
        </select>
      </label>

      {condition.operator === 'equals' && (
        <ValueInput
          label={labels.compareValue}
          node={condition.compareValue}
          fields={fields}
          onChange={value => update('compareValue', value)}
        />
      )}
    </>
  )
}


export default function ConditionGroup({
  group,
  fields,
  ValueInput,
  onAction,
}) {
  const multiple = group.children.length > 1

  const shared = { fields, ValueInput, onAction }

  // Group actions target this group, even when removing
  // one of its children.
  function send(type, details = {}) {
    onAction({ type, id: group.id, ...details })
  }

  return (
    <fieldset>
      <legend>{labels.conditions}</legend>

      {multiple && (
        <label>
          {labels.match}{' '}
          <select
            value={group.operator}
            onChange={e => send('SET_GROUP_OPERATOR', {
              value: e.target.value,
            })}
          >
            <option value="and">{labels.all}</option>
            <option value="or">{labels.any}</option>
          </select>
        </label>
      )}

      <ol>
        {group.children.map(child => (
          <li key={child.id}>

            {child.type === 'group' ? (
              <ConditionGroup group={child} {...shared} />
            ) : (
              <ConditionRow condition={child} {...shared} />
            )}

            {multiple && (
              <button
                type="button"
                onClick={() => send('REMOVE_CHILD', {
                  childId: child.id,
                })}
              >
                {child.type === 'group'
                  ? labels.removeGroup
                  : labels.removeCondition}
              </button>
            )}

          </li>
        ))}
      </ol>

      <button
        type="button"
        onClick={() => send('ADD_CONDITION')}
      >
        {labels.addCondition}
      </button>{' '}

      <button
        type="button"
        onClick={() => send('ADD_GROUP')}
      >
        {labels.addGroup}
      </button>
    </fieldset>
  )
}
