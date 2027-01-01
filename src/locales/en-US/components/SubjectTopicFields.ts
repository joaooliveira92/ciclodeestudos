export default {
  newSubject: '+ New subject…',
  editSubject: 'Edit subject…',
  topicOptional: 'Topic (optional)',
  newTopic: '+ New topic…',
  editTopic: 'Edit topic…',
  title: (edit: boolean, what: 'subject' | 'topic'): string =>
    what === 'subject' ? (edit ? 'Edit subject' : 'New subject') : edit ? 'Edit topic' : 'New topic',
  enterName: 'Enter the name.',
  name: 'Name',
};
