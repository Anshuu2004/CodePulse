import 'reflect-metadata';
import {
  COMMAND_HANDLER_METADATA,
  CommandHandler,
  EVENTS_HANDLER_METADATA,
  EventsHandler,
  QUERY_HANDLER_METADATA,
  QueryHandler,
} from './cqrs.decorators';
import { ICommand, IEvent, IQuery } from './cqrs.types';

class SampleCommand implements ICommand {
  readonly type = 'SampleCommand';
}

class SampleQuery implements IQuery {
  readonly type = 'SampleQuery';
}

class SampleEvent implements IEvent {
  readonly type = 'SampleEvent';
}

@CommandHandler(SampleCommand)
class SampleCommandHandler {}

@QueryHandler(SampleQuery)
class SampleQueryHandler {}

@EventsHandler(SampleEvent)
class SampleEventsHandler {}

describe('CQRS decorators', () => {
  it('attaches command, query, and event metadata to decorated handler classes', () => {
    expect(Reflect.getMetadata(COMMAND_HANDLER_METADATA, SampleCommandHandler)).toBe(SampleCommand);
    expect(Reflect.getMetadata(QUERY_HANDLER_METADATA, SampleQueryHandler)).toBe(SampleQuery);
    expect(Reflect.getMetadata(EVENTS_HANDLER_METADATA, SampleEventsHandler)).toEqual([SampleEvent]);
  });
});
