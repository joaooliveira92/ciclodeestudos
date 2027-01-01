export default {
  topicDeleted: (name: string) => `Topic “${name}” deleted`,
  activityDeleted: 'Activity deleted',
  mockDeleted: (name: string) => `Mock exam “${name}” deleted`,
  moduleRemoved: (name: string) => `Module “${name}” removed`,
  subjectRemoved: (name: string) => `Subject “${name}” removed`,
  saveFailed: 'Could not save',
  undo: 'Undo',
  timerAdjusted: 'The running timer belonged to data that was replaced and has been adjusted.',
  previousBack: 'Previous data is back',
  restored: 'Backup restored',
  reset: 'Defaults restored',
  autoStopped: 'Automatic backup was turned off, so that its file isn’t overwritten.',
};
