import {
  ValidatorConstraint,
  ValidatorConstraintInterface,
  ValidationArguments,
  registerDecorator,
  ValidationOptions,
} from 'class-validator';

@ValidatorConstraint({ name: 'EitherOr', async: false })
export class EitherOrConstraint implements ValidatorConstraintInterface {
  validate(value: any, args: ValidationArguments): boolean {
    const [relatedPropertyName] = args.constraints as string[];
    const obj = args.object as Record<string, unknown>;
    const relatedValue = obj[relatedPropertyName];

    // Exactly one should be defined (XOR)
    // Valid: value is defined and relatedValue is not, OR value is not defined and relatedValue is defined
    // Invalid: both are defined, OR neither is defined
    const hasValue = value !== undefined && value !== null && value !== '';
    const hasRelatedValue =
      relatedValue !== undefined &&
      relatedValue !== null &&
      relatedValue !== '';

    return (hasValue && !hasRelatedValue) || (!hasValue && hasRelatedValue);
  }

  defaultMessage(args: ValidationArguments): string {
    const [relatedPropertyName] = args.constraints as string[];
    const obj = args.object as Record<string, unknown>;
    const value = obj[args.property];
    const relatedValue = obj[relatedPropertyName];

    if (value && relatedValue) {
      return `Both ${args.property} and ${relatedPropertyName} cannot be provided at the same time`;
    }
    return `Either ${args.property} or ${relatedPropertyName} must be provided`;
  }
}

export function EitherOr(
  property: string,
  validationOptions?: ValidationOptions,
) {
  return function (object: object, propertyName: string) {
    registerDecorator({
      name: 'eitherOr',
      target: object.constructor,
      propertyName: propertyName,
      constraints: [property],
      options: validationOptions,
      validator: EitherOrConstraint,
    });
  };
}
