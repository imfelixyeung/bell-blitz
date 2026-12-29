export const fruits = [
    "apple",
    "avocado",
    "banana",
    "grape",
    //
] as const;
export type Fruit = (typeof fruits)[number];

export const fruitLabels: Record<Fruit, string> = {
    apple: "Apple",
    avocado: "Avocado",
    banana: "Banana",
    grape: "Grape",
};

export const fruitCounts = [1, 2, 3, 4, 5] as const;
export type FruitCount = (typeof fruitCounts)[number];

const fruitCountOccurrences: Record<FruitCount, number> = {
    1: 5,
    2: 3,
    3: 3,
    4: 2,
    5: 1,
};

export type Card = {
    fruit: Fruit;
    count: FruitCount;
};

export const makeDeck: () => Card[] = () =>
    fruits.flatMap((fruit) =>
        Object.entries(fruitCountOccurrences).flatMap(([count, occurrence]) =>
            Array.from({ length: occurrence }).map(() => ({
                fruit,
                count: Number(count) as FruitCount,
            })),
        ),
    );
