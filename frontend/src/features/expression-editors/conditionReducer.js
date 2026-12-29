function createCondition(id) {
  return {
    id,
    type: 'condition',
    sourceField: '',
    operator: 'equals',
    compareValue: { op: 'literal', value: '' },
  }
}

// Each new group needs two IDs: one for itself and one for its first row.
function createGroup(id) {
  return {
    id,
    type: 'group',
    operator: 'and',
    children: [createCondition(id + 1)],
  }
}

export function createConditionState() {
  return { root: createGroup(0), nextId: 2 }
}


// Find the target by ID. Copy only the groups on the path back to the root.
function updateNode(node, id, change) {
  if (node.id === id) return change(node)
  if (node.type !== 'group') return node

  for (const [index, child] of node.children.entries()) {
    const updated = updateNode(child, id, change)

    if (updated === child) continue

    const children = [...node.children]
    children[index] = updated

    return { ...node, children }
  }

  return node
}


export function conditionReducer(state, action) {
  let nextId = state.nextId

  const root = updateNode(state.root, action.id, node => {

    // Operations targeting individual conditions.
    if (node.type === 'condition') {
      if (action.type !== 'UPDATE_CONDITION') return node

      if (!['sourceField', 'operator', 'compareValue'].includes(action.key)) {
        return node
      }

      if (node[action.key] === action.value) return node

      return { ...node, [action.key]: action.value }
    }

    // Operations targeting condition groups.
    switch (action.type) {
      case 'SET_GROUP_OPERATOR':
        if (action.value !== 'and' && action.value !== 'or') return node
        if (node.operator === action.value) return node

        return { ...node, operator: action.value }

      case 'ADD_CONDITION': {
        const child = createCondition(nextId)
        nextId += 1

        return {
          ...node,
          children: [...node.children, child],
        }
      }

      case 'ADD_GROUP': {
        const group = createGroup(nextId)
        nextId += 2

        return {
          ...node,
          children: [...node.children, group],
        }
      }

      case 'REMOVE_CHILD': {
        // The compiler requires at least one condition in every group.
        if (node.children.length === 1) return node

        const children = node.children.filter(
          child => child.id !== action.childId
        )

        if (children.length === node.children.length) return node

        return { ...node, children }
      }

      default:
        return node
    }
  })

  return root === state.root ? state : { root, nextId }
}
